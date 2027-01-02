import { DatasetFileSchema, parseEnvelope } from '@poe/contracts';
import type { DatasetEntry } from '@poe/contracts';
import { chunkOrder } from '@poe/core';
import type { ChunkOrder } from '@poe/core';

import type { CatalogueIds } from '../../catalogue/catalogue-ids.ts';
import type { ChunkSetup, GateResult } from '../run-chunk.ts';
import type { CuratedEntry, RunStartCheck } from '../sync-profile.ts';
import { isControlDue } from './entry-failures.ts';
import { loadEnvelope } from './load-envelope.ts';
import type { RunState } from './run-state.ts';

type GateYield = Extract<GateResult, { kind: 'yield' }>;

/** The tracked list, dataset, shell `load` and committed catalogue, in AD-12's cost order. */
export async function loadRunInputs<Entry extends CuratedEntry>(
  state: RunState<Entry>,
): Promise<{ ready: ChunkSetup<Entry>; ids: CatalogueIds }> {
  const { fs } = state.ports;
  const { paths, parseTracked, explainTrackedVersion } = state.profile;
  const tracked = await loadEnvelope(fs, paths.tracked, parseTracked, explainTrackedVersion);
  state.entries = tracked?.entries ?? [];
  // Absent means every entry is never attempted.
  state.dataset = await loadEnvelope(fs, paths.dataset, (data) => parseEnvelope(DatasetFileSchema, data));
  // The step and the gate need config values, so the shell builds them here, on the dataset loaded
  // under this lock.
  const ready = await state.ports.load({
    entries: state.entries,
    dataset: state.dataset?.entries ?? [],
    currencyRates: state.dataset?.currencyRates ?? [],
  });
  state.setup = ready;
  state.checkRecords.push(...(ready.records ?? []));
  const catalogue = await state.ports.catalogue();
  if (!catalogue.ok) {
    throw catalogue.error;
  }
  return { ready, ids: catalogue.value };
}

/** The profile's offline checks: a refusal throws pre-order, with the rest already in state. */
export async function checkRunStart<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  ids: CatalogueIds,
): Promise<RunStartCheck> {
  const check = await state.profile.checkRunStart({
    fs: state.ports.fs,
    entries: state.entries,
    dataset: state.dataset?.entries ?? [],
    ids,
    log: state.log,
  });
  state.coverageFigures = check.coverageFigures;
  state.marked = check.marked;
  state.checkRecords.push(...check.records);
  check.gate();
  return check;
}

/** The instant of the price, when the last attempt gave it. */
function lastPricedAt(published: DatasetEntry | undefined): number | undefined {
  return published?.price.state === 'priced' && published.price.observation.observedAt === published.lastAttemptedAt
    ? Date.parse(published.lastAttemptedAt)
    : undefined;
}

/** The entry with the newest price that its last attempt gave, outside the series of failures. */
function newestPriced<Entry extends CuratedEntry>(
  candidates: readonly Entry[],
  keyOf: (entry: Entry) => string,
  orderDataset: readonly DatasetEntry[],
): Entry | undefined {
  const byKey = new Map(orderDataset.map((entry) => [entry.entryKey, entry]));
  let newest: { readonly entry: Entry; readonly at: number } | undefined;
  for (const entry of candidates) {
    const at = lastPricedAt(byKey.get(keyOf(entry)));
    if (at !== undefined && (newest === undefined || at > newest.at)) {
      newest = { entry, at };
    }
  }
  return newest?.entry;
}

/** The entry most likely to be answered, when two failures in a row need a test (AD-9). */
function chooseControl<Entry extends CuratedEntry>(
  { ports, profile }: RunState<Entry>,
  tracked: readonly Entry[],
  orderDataset: readonly DatasetEntry[],
): Entry | undefined {
  const counts = ports.session?.entryFailures?.counts;
  if (counts === undefined || !isControlDue(counts)) {
    return undefined;
  }
  const candidates = tracked.filter((entry) => entry.status === 'active' && !counts.series.has(profile.keyOf(entry)));
  return newestPriced(candidates, profile.keyOf, orderDataset);
}

/** Row 1 after a failure in it (AD-9): the rotation goes first once, and the pinned entries that failed go last. */
function afterFailedPinned<Entry extends CuratedEntry>(
  { ports, profile }: RunState<Entry>,
  plan: ChunkOrder<Entry>,
): ChunkOrder<Entry> {
  const counts = ports.session?.entryFailures?.counts;
  if (counts === undefined) {
    return plan;
  }
  if (counts.isRotationNext && plan.rotation.length > 0) {
    return { ...plan, pinned: [] };
  }
  const failed = [...counts.failedOnce];
  const placeOf = (entry: Entry): number => failed.indexOf(profile.keyOf(entry));
  return { ...plan, pinned: plan.pinned.toSorted((a, b) => placeOf(a) - placeOf(b)) };
}

export function planOrder<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  check: RunStartCheck,
): ChunkOrder<Entry> {
  const { ports, entries, profile } = state;
  const tracked = entries.filter((entry) => !check.excludedKeys.has(profile.keyOf(entry)));
  const plan = chunkOrder(
    {
      tracked,
      dataset: check.orderDataset,
      completed: state.progress?.completed ?? [],
      now: ports.clock.now(),
      ...(ports.session?.pinnedMaxAgeMs !== undefined && { pinnedMaxAgeMs: ports.session.pinnedMaxAgeMs }),
    },
    profile,
  );
  state.order = plan;
  state.control = chooseControl(state, tracked, check.orderDataset);
  ports.session?.onOrder?.(plan.newPass);
  return afterFailedPinned(state, plan);
}

/** The league gate, the one run-start check that costs a request (AD-12); a session may skip it. */
export async function runLeagueGate<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  ready: ChunkSetup<Entry>,
  plan: ChunkOrder<Entry>,
): Promise<GateYield | undefined> {
  const confirmed = state.unsaved.isLeagueCheckDue ? undefined : state.ports.session?.confirmedLeague;
  const isAlreadyConfirmed = confirmed !== undefined && !plan.newPass && confirmed === ready.publication.league;
  if (isAlreadyConfirmed || ready.gate === undefined) {
    return undefined;
  }
  state.unsaved.isLeagueCheckDue = true;
  const gated = await ready.gate({ entries: state.entries });
  return gated.kind === 'yield' ? gated : undefined;
}
