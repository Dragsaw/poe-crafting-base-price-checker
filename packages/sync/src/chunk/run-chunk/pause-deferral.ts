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
import {
  dropSavedPause,
  hasLiveTime,
  isProgressWritten,
  laterTimes,
  loadPauseFile,
  PAUSE_PATH,
  saveInPauseFile,
} from './pause-store.ts';
import type { PauseFile, PauseTimes, UnsavedPause } from './pause-store.ts';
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
  /** `undefined` when it could not be read. */
  readonly pauseFile: PauseFile | undefined;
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

interface PauseFileLoad extends TimesLoad {
  readonly file: PauseFile | undefined;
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

async function loadPause(fs: FilesystemPort, isCutKnown: boolean): Promise<PauseFileLoad> {
  const path = PAUSE_PATH;
  try {
    const file = await loadPauseFile(fs, isCutKnown);
    return { path, times: file.times, file };
  } catch (error) {
    return { path, times: undefined, file: undefined, fault: { path, error: namedError(path, error) } };
  }
}

/** The latest instant of one field; the first load wins a tie. */
function latestOf(loads: readonly TimesLoad[], field: 'notBefore' | 'authHoldOffUntil'): PauseEnd | undefined {
  let latest: PauseEnd | undefined;
  for (const { path, times } of loads) {
    const until = times?.[field];
    if (until !== undefined && (latest === undefined || Date.parse(until) > Date.parse(latest.until))) {
      latest = { until, path };
    }
  }
  return latest;
}

/** Read before every other load, from each profile: a switch must not lose a pause (AD-8, AD-46). */
export async function loadPenaltyMemory(
  fs: FilesystemPort,
  ownPath: string,
  memory?: { readonly unsaved: UnsavedPause; readonly now: string },
): Promise<PenaltyMemory> {
  const own = await loadProgress(fs, ownPath);
  const others = await Promise.all(otherProgressPaths(ownPath).map((path) => loadProgress(fs, path)));
  const { times = {}, isPauseFileCut = false } = memory?.unsaved ?? {};
  const pause = await loadPause(fs, isPauseFileCut && memory !== undefined && hasLiveTime(times, memory.now));
  const loads: readonly TimesLoad[] = [own, ...others, pause, { path: UNSAVED_SOURCE, times }];
  return {
    progress: own.times,
    isProgressReadable: own.fault === undefined,
    pauseFile: pause.file,
    faults: loads.flatMap(({ fault }) => (fault === undefined ? [] : [fault])),
    notBefore: latestOf(loads, 'notBefore'),
    authHoldOffUntil: latestOf(loads, 'authHoldOffUntil')?.until,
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

/** `true` when the own progress file took `times`; its completions stay. */
async function isTakenByProgress<Entry extends CuratedEntry>(
  { ports, profile, log, unsaved }: RunContext<Entry>,
  { progress, isProgressReadable }: PenaltyMemory,
  times: PauseTimes,
): Promise<boolean> {
  if (!isProgressReadable) {
    return false;
  }
  const isWritten = await isProgressWritten({ ports, log }, profile.paths.progress, {
    schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION,
    completed: progress?.completed ?? [],
    ...times,
  });
  if (isWritten && unsaved.times.authHoldOffUntil !== undefined && ports.auth?.pendingHoldOff() === 'write') {
    ports.auth.holdOffApplied('write');
  }
  return isWritten;
}

/** `false` too when the lock cannot be read: the pause then stays in memory. */
async function isStillMine<Entry extends CuratedEntry>({ ports, log, mine }: RunContext<Entry>): Promise<boolean> {
  try {
    return await isLockHeld(ports.fs, mine);
  } catch (error) {
    log(`sync: reading the lock failed: ${messageOf(error)}`);
    return false;
  }
}

/** Saves what an earlier chunk of this process could not. After a fault it stays in memory. */
async function saveFromMemory<Entry extends CuratedEntry>(
  context: RunContext<Entry>,
  memory: PenaltyMemory,
): Promise<void> {
  if (!(await isStillMine(context))) {
    return;
  }
  const { pauseFile } = memory;
  const saver = { ...context, pauseFile };
  const inFiles = laterTimes(memory.progress ?? {}, pauseFile?.times ?? {});
  const times = laterTimes(inFiles, context.unsaved.times);
  await ((await isTakenByProgress(context, memory, times)) ? dropSavedPause(saver) : saveInPauseFile(saver, times));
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
    await saveFromMemory(context, memory);
  }
  const { until: notBefore, path } = latest;
  const source = path === context.profile.paths.progress ? '' : ` in ${path}`;
  context.log(
    `sync: a previous chunk set a pause until ${notBefore}${source} (a 429 or a rejected request); nothing sent this invocation`,
  );
  // The pause ends the run before the place that throws a fault.
  logFaults(context.log, faults);
  if (context.records.length > 0 && (await isLockHeld(fs, context.mine))) {
    await writePauseReport(context);
  }
  return { kind: 'deferred', completed: [], entries: [], records: context.records, notBefore };
}
