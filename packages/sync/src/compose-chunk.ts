/** The one chunk composition of the `pnpm sync*` commands; loads run under the lock (AD-7). */

import type { ClockPort, DatasetEntry, FilesystemPort, GitPort, HttpPort, LeagueId, TrackedEntry } from '@poe/contracts';
import { isAnyPricedInLeague } from '@poe/core';

import { loadCatalogueIds } from './catalogue/catalogue-ids.ts';
import { runChunk, writeStderr } from './chunk/run-chunk.ts';
import type { ChunkOutcome, ChunkPorts, ChunkSession, ChunkStep } from './chunk/run-chunk.ts';
import type { UnsavedPause } from './chunk/run-chunk/pause-store.ts';
import { CRAFTING_BASES_PROFILE } from './chunk/sync-profile.ts';
import type { CuratedEntry, ProfileFiles, SyncProfile } from './chunk/sync-profile.ts';
import { createLeagueGate } from './league/league-gate.ts';
import { loadConfig } from './load-config.ts';
import type { DataFileResult } from './load-data-file.ts';
import { checkPinnedCap, PinnedCapExceededError, pinnedStarvationRecord } from './pinned-cap.ts';
import { loadCurrencies } from './pricing/load-currencies.ts';
import { loadItemTypes } from './pricing/load-item-types.ts';
import { outputRates, resolveRates, withoutCurrencies } from './pricing/normalise.ts';
import type { ItemTypes } from './pricing/search-body.ts';
import { parseSyncProfileName, SYNC_PROFILE_ENV_VAR, SYNC_PROFILE_PATHS } from './rare-jewels/profile-selection.ts';
import type { SyncProfileName } from './rare-jewels/profile-selection.ts';
import { RARE_JEWELS_PROFILE } from './rare-jewels/profile.ts';
import { createRequestCounter } from './request-counter.ts';
import type { RequestCounter } from './request-counter.ts';
import { createTradeGovernor } from './trade/client.ts';
import type { PacingState, TradeGovernor } from './trade/client.ts';
import type { SessionAuth } from './trade/session-auth.ts';
import { INVALID_REQUEST_THRESHOLD } from './trade/invalid-requests.ts';

export interface ComposeChunkPorts<Entry = TrackedEntry> {
  readonly fs: FilesystemPort;
  readonly clock: ClockPort;
  /** The one port every trade request goes out on. */
  readonly http: HttpPort;
  /** Read-only: the tracked list's last commit author date. */
  readonly git: GitPort;
  readonly wait: (ms: number) => Promise<void>;
  /** The whole `User-Agent` header (NFR-9). */
  readonly userAgent: string;
  /** The process id written into the lock. */
  readonly pid: number;
  /** One line of operator output. Defaults to stderr inside `runChunk`. */
  readonly log?: (line: string) => void;
  /** Only the dry run passes one, to skip an entry with no recorded fixture (`dry-run.ts`). */
  readonly wrapStep?: (step: ChunkStep<Entry>, context: StepContext) => ChunkStep<Entry>;
  /** Session only (`./sync.ts`): the pacing memory a chunk's governor starts from (AD-8). */
  readonly pacing?: PacingState;
  /** The session only: pace with the even spread (`spreadBeforeNext`). */
  readonly spread?: boolean;
  /** Session only: the counter shared across chunks, so the report covers the pass. */
  readonly requests?: RequestCounter;
  /** The session only: the chunk's session options (`ChunkSession`). */
  readonly session?: ChunkSession;
  /** The session only: the pause that no file holds yet. */
  readonly unsavedPause?: UnsavedPause;
  /** Live shells only: the process auth holder (AD-30), given to each governor. */
  readonly auth?: SessionAuth;
}

/** The load-time values the pricing step was built on. */
export interface StepContext {
  readonly league: LeagueId;
  readonly itemTypes: ItemTypes;
}

export interface ComposedChunk<Entry = TrackedEntry> {
  /** The runner's ports, as composed. */
  readonly ports: ChunkPorts<Entry>;
  /** Runs the chunk once. Throws what the chunk throws. */
  readonly run: () => Promise<ChunkOutcome>;
  /** The pacing memory of its governor, for the stored search limits (AD-46). */
  readonly pacing: PacingState;
}

function valueOf<T>(loaded: DataFileResult<T>): T {
  if (!loaded.ok) {
    throw loaded.error;
  }
  return loaded.value;
}

type ChunkGovernor = TradeGovernor<'league-validation' | 'tracked-list'>;

function createChunkGovernor(options: Omit<ComposeChunkPorts, 'wrapStep'>, requests: RequestCounter): ChunkGovernor {
  const { clock, http, wait, userAgent, log, pacing, spread, auth } = options;
  // A fresh governor per chunk: its invalid-request counts stay per chunk,
  // while a session's pacing memory carries across (AD-8).
  return createTradeGovernor({
    http: {
      'league-validation': requests.counted(http, 'league-validation'),
      'tracked-list': requests.counted(http, 'tracked-list'),
    },
    clock,
    wait,
    userAgent,
    invalidRequestThreshold: INVALID_REQUEST_THRESHOLD,
    // A 429's diagnostic line goes where the chunk's own lines go.
    log: log ?? writeStderr,
    ...(pacing !== undefined && { pacing }),
    ...(spread !== undefined && { spread }),
    // The probe goes out on its own counted port, so the report's
    // `session-probe` figure is its one trace (AD-12, AD-30).
    ...(auth !== undefined && { auth: { holder: auth, probe: requests.counted(http, 'session-probe') } }),
  });
}

function hasPriceInLeague<Entry extends CuratedEntry>(
  entries: readonly Entry[],
  dataset: readonly DatasetEntry[],
  league: LeagueId,
  { keyOf }: Pick<SyncProfile<Entry>, 'keyOf'>,
): boolean {
  const keys = entries.filter((entry) => entry.status !== 'pruned').map((entry) => keyOf(entry));
  return isAnyPricedInLeague(keys, new Map(dataset.map((entry) => [entry.entryKey, entry])), league);
}

function createChunkLoad<Entry extends CuratedEntry>(
  options: ComposeChunkPorts<Entry>,
  clients: ChunkGovernor['clients'],
  profile: SyncProfile<Entry>,
): ChunkPorts<Entry>['load'] {
  const { fs, clock, wrapStep } = options;
  return async ({ entries, dataset, currencyRates }) => {
    const config = valueOf(await loadConfig(fs));
    // Straight after the config, so a later refusal cannot hide an excess.
    const cap = checkPinnedCap(entries, config, profile);
    if (!cap.ok) {
      throw new PinnedCapExceededError(cap.error);
    }
    const usedRates = withoutCurrencies(valueOf(await loadCurrencies(fs)), profile.unusedCurrencyIds);
    const resolved = resolveRates(usedRates, currencyRates);
    const { rates } = resolved;
    const itemTypes = valueOf(await loadItemTypes(fs));
    const { league } = config;
    const step = profile.createStep({
      client: clients['tracked-list'],
      league,
      rates,
      itemTypes,
      dataset,
      clock,
      keepsOtherLeaguePrices: profile.showsPreviousLeague === true && !hasPriceInLeague(entries, dataset, league, profile),
    });
    return {
      publication: { league, currencyRates: outputRates(rates) },
      starvationRecord: (starvation) => pinnedStarvationRecord(starvation, config),
      records: resolved.records,
      gate: createLeagueGate({ client: clients['league-validation'], league }),
      step: wrapStep === undefined ? step : wrapStep(step, { league, itemTypes }),
    };
  };
}

function composeProfileChunk<Entry extends CuratedEntry>(
  options: ComposeChunkPorts<Entry>,
  profile: SyncProfile<Entry>,
): ComposedChunk<Entry> {
  const { fs, clock, git, pid, log, session, unsavedPause, auth } = options;

  const requests = options.requests ?? createRequestCounter();
  const governor = createChunkGovernor(options, requests);

  const ports: ChunkPorts<Entry> = {
    fs,
    clock,
    pid,
    git,
    requests,
    load: createChunkLoad(options, governor.clients, profile),
    catalogue: () => loadCatalogueIds(fs),
    // The runner sees narrow ports, never the holder: the run-start hold-off
    // settle, the pending hold-off action and the redaction.
    ...(auth !== undefined && {
      auth: {
        settleHeldOffIfDue: (holdOffUntil, now) => {
          auth.settleHeldOffIfDue(holdOffUntil, now);
        },
        pendingHoldOff: () => auth.pendingHoldOff(),
        holdOffApplied: (action) => {
          auth.holdOffApplied(action);
        },
        redactEvidence: (text) => auth.redactEvidence(text),
      },
    }),
    ...(log !== undefined && { log }),
    ...(session !== undefined && { session }),
    ...(unsavedPause !== undefined && { unsavedPause }),
  };

  return { ports, run: () => runChunk(ports, profile), pacing: governor.pacing };
}

/** Without `profile` the chunk prices the crafting bases; another entry type has to bring its own. */
export function composeChunk(options: ComposeChunkPorts): ComposedChunk;
export function composeChunk<Entry extends CuratedEntry>(
  options: ComposeChunkPorts<Entry>,
  profile: SyncProfile<Entry>,
): ComposedChunk<Entry>;
export function composeChunk(
  options: ComposeChunkPorts,
  profile: SyncProfile<TrackedEntry> = CRAFTING_BASES_PROFILE,
): ComposedChunk {
  return composeProfileChunk(options, profile);
}

/** A descriptor with its entry type closed over, so no caller can pair files with another step. */
export interface RunnableProfile {
  readonly files: ProfileFiles;
  readonly compose: (options: Omit<ComposeChunkPorts, 'wrapStep'>) => Pick<ComposedChunk, 'run' | 'pacing'>;
}

/** A valid name can be absent: the command then refuses. */
export type ProfileRegistry = Readonly<Partial<Record<SyncProfileName, RunnableProfile>>>;

export function bindProfile<Entry extends CuratedEntry>(profile: SyncProfile<Entry>): RunnableProfile {
  return { files: profile, compose: (options) => composeProfileChunk(options, profile) };
}

/** The profiles this build can sync. */
export const SYNC_PROFILES = {
  'crafting-bases': bindProfile(CRAFTING_BASES_PROFILE),
  'rare-jewels': bindProfile(RARE_JEWELS_PROFILE),
} as const satisfies ProfileRegistry;

export type ProfileSelection =
  | { readonly ok: true; readonly profile: RunnableProfile }
  | { readonly ok: false; readonly message: string };

function hasPathsOf({ paths }: ProfileFiles, name: SyncProfileName): boolean {
  const expected = SYNC_PROFILE_PATHS[name];
  return (['tracked', 'dataset', 'report', 'progress'] as const).every((file) => paths[file] === expected[file]);
}

export function selectRunnableProfile(
  environment: Readonly<Record<string, string | undefined>>,
  registry: ProfileRegistry = SYNC_PROFILES,
): ProfileSelection {
  const parsed = parseSyncProfileName(environment);
  if (!parsed.ok) {
    return parsed;
  }
  const { name } = parsed;
  const profile = registry[name];
  if (profile === undefined) {
    return { ok: false, message: `${SYNC_PROFILE_ENV_VAR} selects ${name}, which this build cannot sync.` };
  }
  // Other paths could write the files of another profile (INV-13) or hide its pause (INV-7).
  return hasPathsOf(profile.files, name)
    ? { ok: true, profile }
    : { ok: false, message: `${SYNC_PROFILE_ENV_VAR} selects ${name}, whose descriptor has the wrong data paths.` };
}
