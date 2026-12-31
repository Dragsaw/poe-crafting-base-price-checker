import {
  parseEnvelope,
  SYNC_PROGRESS_SCHEMA_VERSION,
  SyncProgressFileSchema,
  SyncReportFileSchema,
} from '@poe/contracts';
import type { FilesystemPort, SyncProgressFile } from '@poe/contracts';

import { DataFileError } from '../../load-data-file.ts';
import { otherProgressPaths } from '../../rare-jewels/profile-selection.ts';
import { writeArtifact } from '../../write-artifact.ts';
import { isLockHeld } from '../lock.ts';
import type { ChunkOutcome } from '../run-chunk.ts';
import { buildSyncReport } from '../sync-report.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { loadEnvelope } from './load-envelope.ts';
import { decidingHoldOff, hasLiveTime, isHoldOffSet, isPauseWritten, isStillMine, laterInstant, pauseTimes } from './pause-store.ts';
import type { PauseTimes } from './pause-store.ts';
import { carriedCoverage } from './run-state.ts';
import type { RunContext } from './run-state.ts';

/** Stands in a log line for the path of a pause that no file holds. */
const UNSAVED_SOURCE = 'the memory of this process';

interface ProgressFault {
  readonly path: string;
  readonly error: unknown;
}

interface PauseEnd {
  readonly until: string;
  /** The file that holds it, or `UNSAVED_SOURCE`. */
  readonly path: string;
}

export interface PenaltyMemory {
  /** The run's own progress only: each progress write carries its hold-off forward. */
  readonly progress: SyncProgressFile | undefined;
  readonly isProgressReadable: boolean;
  /** An unreadable file throws later, at the usual place, so the run still reports. */
  readonly faults: readonly ProgressFault[];
  readonly notBefore: PauseEnd | undefined;
  readonly authHoldOffUntil: string | undefined;
}

interface TimesLoad {
  readonly path: string;
  readonly times: PauseTimes | undefined;
  readonly fault?: ProgressFault;
}

interface ProgressLoad extends TimesLoad {
  readonly times: SyncProgressFile | undefined;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** A plain error, not a `DataFileError`: a session retries it and does not wait for an edit. */
function namedError(path: string, error: unknown): unknown {
  return error instanceof DataFileError ? error : new Error(`${path}: ${messageOf(error)}`, { cause: error });
}

async function loadProgress(fs: FilesystemPort, path: string): Promise<ProgressLoad> {
  try {
    const times = await loadEnvelope(fs, path, (data) => parseEnvelope(SyncProgressFileSchema, data));
    return { path, times };
  } catch (error) {
    return { path, times: undefined, fault: { path, error: namedError(path, error) } };
  }
}

/** The latest pause; the first load wins a tie. */
function latestPause(loads: readonly TimesLoad[]): PauseEnd | undefined {
  let latest: PauseEnd | undefined;
  for (const { path, times } of loads) {
    const until = times?.notBefore;
    if (until !== undefined && (latest === undefined || Date.parse(until) > Date.parse(latest.until))) {
      latest = { until, path };
    }
  }
  return latest;
}

function holdOffOf(loads: readonly TimesLoad[], now: string): string | undefined {
  let deciding: string | undefined;
  for (const { times } of loads) {
    deciding = decidingHoldOff(deciding, times?.authHoldOffUntil, now);
  }
  return deciding;
}

/** Read before every other load, from each profile: a switch must not lose a pause (AD-8, AD-46). */
export async function loadPenaltyMemory(
  fs: FilesystemPort,
  ownPath: string,
  now: string,
  unsaved: PauseTimes = {},
): Promise<PenaltyMemory> {
  const own = await loadProgress(fs, ownPath);
  const others = await Promise.all(otherProgressPaths(ownPath).map((path) => loadProgress(fs, path)));
  const loads: readonly TimesLoad[] = [own, ...others, { path: UNSAVED_SOURCE, times: unsaved }];
  return {
    progress: own.times,
    isProgressReadable: own.fault === undefined,
    faults: loads.flatMap(({ fault }) => (fault === undefined ? [] : [fault])),
    notBefore: latestPause(loads),
    authHoldOffUntil: holdOffOf(loads, now),
  };
}

export function logFaults(log: (line: string) => void, faults: PenaltyMemory['faults']): void {
  for (const { error } of faults) {
    log(`sync: ${messageOf(error)}`);
  }
}

/** The one write of a deferred run: a broken stale lock's record is the only trace of the crash. */
async function writePauseReport<Entry extends CuratedEntry>(context: RunContext<Entry>): Promise<void> {
  const { fs, clock } = context.ports;
  const { report } = context.profile.paths;
  const previous = await loadEnvelope(fs, report, (data) => parseEnvelope(SyncReportFileSchema, data));
  await writeArtifact(
    fs,
    report,
    SyncReportFileSchema,
    buildSyncReport({
      previous,
      newRecords: context.records,
      // The pause is no re-read of the weights file: the figure stays.
      figures: { requestsBySource: {}, notReachedCount: 0, ...carriedCoverage(previous) },
      runStartedAt: context.mine.startedAt,
      runFinishedAt: clock.now(),
    }),
  );
}

function isBefore(now: string, notBefore: string): boolean {
  return Date.parse(now) < Date.parse(notBefore);
}

/** What saving a remembered pause needs, for a deferred chunk and for a session that stops. */
export type PauseSaver = Pick<RunContext<CuratedEntry>, 'log' | 'mine' | 'unsaved'> & {
  readonly ports: Pick<RunContext<CuratedEntry>['ports'], 'fs' | 'clock' | 'auth'>;
  readonly progressPath: string;
};

/** A pending `clear` leaves out the hold-off that progress still holds: a live login ended it (AD-30). */
function timesFromMemory({ ports, unsaved }: PauseSaver, { progress }: PenaltyMemory): PauseTimes {
  const { notBefore, authHoldOffUntil } = unsaved.times;
  return pauseTimes(
    laterInstant(progress?.notBefore, notBefore),
    ports.auth?.pendingHoldOff() === 'clear'
      ? undefined
      : decidingHoldOff(progress?.authHoldOffUntil, authHoldOffUntil, ports.clock.now()),
  );
}

function settleSavedHoldOff({ ports: { auth }, unsaved }: PauseSaver): void {
  const action = auth?.pendingHoldOff();
  if (action === 'clear' || (isHoldOffSet(action) && unsaved.times.authHoldOffUntil !== undefined)) {
    auth?.holdOffApplied(action);
  }
}

/** Saves what an earlier chunk of this process could not. After a fault it stays in memory. */
export async function saveFromMemory(saver: PauseSaver, memory: PenaltyMemory): Promise<void> {
  const { unsaved, progressPath } = saver;
  // A refused progress file is not replaced: only a person can repair it.
  if (!memory.isProgressReadable || !(await isStillMine(saver))) {
    return;
  }
  const isWritten = await isPauseWritten(saver, progressPath, {
    schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION,
    completed: memory.progress?.completed ?? [],
    ...timesFromMemory(saver, memory),
  });
  if (!isWritten) {
    return;
  }
  settleSavedHoldOff(saver);
  unsaved.times = {};
}

/** Before `notBefore` the run sends nothing. It writes only an unsaved pause and a broken lock's record. */
export async function deferIfPaused<Entry extends CuratedEntry>(
  context: RunContext<Entry>,
  memory: PenaltyMemory,
): Promise<ChunkOutcome | undefined> {
  const { fs, clock } = context.ports;
  const { notBefore: latest, faults } = memory;
  if (latest === undefined || !isBefore(clock.now(), latest.until)) {
    return undefined;
  }
  if (hasLiveTime(context.unsaved.times, clock.now())) {
    await saveFromMemory({ ...context, progressPath: context.profile.paths.progress }, memory);
  }
  const { until: notBefore, path } = latest;
  const source = path === context.profile.paths.progress ? '' : ` in ${path}`;
  context.log(
    `sync: a previous chunk set a pause until ${notBefore}${source} (a 429, a rejected request or a failed login); nothing sent this invocation`,
  );
  // The pause ends the run before the place that throws a fault.
  logFaults(context.log, faults);
  if (context.records.length > 0 && (await isLockHeld(fs, context.mine))) {
    await writePauseReport(context);
  }
  return { kind: 'deferred', completed: [], entries: [], records: context.records, notBefore };
}
