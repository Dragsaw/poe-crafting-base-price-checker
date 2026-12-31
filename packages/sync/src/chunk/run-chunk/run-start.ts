import { DatasetFileSchema, parseEnvelope } from '@poe/contracts';
import { chunkOrder } from '@poe/core';
import type { ChunkOrder } from '@poe/core';

import type { CatalogueIds } from '../../catalogue/catalogue-ids.ts';
import type { ChunkSetup, GateResult } from '../run-chunk.ts';
import type { CuratedEntry, RunStartCheck } from '../sync-profile.ts';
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

export function planOrder<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  check: RunStartCheck,
): ChunkOrder<Entry> {
  const { ports, entries, profile } = state;
  const plan = chunkOrder(
    {
      tracked: entries.filter((entry) => !check.excludedKeys.has(profile.keyOf(entry))),
      dataset: check.orderDataset,
      completed: state.progress?.completed ?? [],
      now: ports.clock.now(),
      ...(ports.session?.pinnedMaxAgeMs !== undefined && { pinnedMaxAgeMs: ports.session.pinnedMaxAgeMs }),
    },
    profile,
  );
  state.order = plan;
  return plan;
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
