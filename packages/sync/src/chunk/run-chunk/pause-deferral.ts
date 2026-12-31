import { parseEnvelope, SyncProgressFileSchema, SyncReportFileSchema } from '@poe/contracts';
import type { FilesystemPort, SyncProgressFile } from '@poe/contracts';

import { DataFileError } from '../../load-data-file.ts';
import { otherProgressPaths } from '../../rare-jewels/profile-selection.ts';
import { writeArtifact } from '../../write-artifact.ts';
import { isLockHeld } from '../lock.ts';
import type { ChunkOutcome } from '../run-chunk.ts';
import { buildSyncReport } from '../sync-report.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { loadEnvelope } from './load-envelope.ts';
import { carriedCoverage } from './run-state.ts';
import type { RunContext } from './run-state.ts';

interface ProgressFault {
  readonly path: string;
  readonly error: unknown;
}

interface PauseEnd {
  readonly until: string;
  /** The progress file that holds it. */
  readonly path: string;
}

export interface PenaltyMemory {
  /** The run's own progress only: each progress write carries its hold-off forward. */
  readonly progress: SyncProgressFile | undefined;
  /** An unreadable progress file throws later, at its usual place, so the run still reports. */
  readonly faults: readonly ProgressFault[];
  readonly notBefore: PauseEnd | undefined;
  readonly authHoldOffUntil: string | undefined;
}

interface ProgressLoad {
  readonly path: string;
  readonly progress: SyncProgressFile | undefined;
  readonly fault: ProgressFault | undefined;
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
    const progress = await loadEnvelope(fs, path, (data) => parseEnvelope(SyncProgressFileSchema, data));
    return { path, progress, fault: undefined };
  } catch (error) {
    return { path, progress: undefined, fault: { path, error: namedError(path, error) } };
  }
}

/** The latest instant of one field; the first load wins a tie. */
function latestOf(loads: readonly ProgressLoad[], field: 'notBefore' | 'authHoldOffUntil'): PauseEnd | undefined {
  let latest: PauseEnd | undefined;
  for (const { path, progress } of loads) {
    const until = progress?.[field];
    if (until !== undefined && (latest === undefined || Date.parse(until) > Date.parse(latest.until))) {
      latest = { until, path };
    }
  }
  return latest;
}

/** Read before every other load, from each profile: a switch must not lose a pause (AD-8, AD-46). */
export async function loadPenaltyMemory(fs: FilesystemPort, ownPath: string): Promise<PenaltyMemory> {
  const own = await loadProgress(fs, ownPath);
  const others = await Promise.all(otherProgressPaths(ownPath).map((path) => loadProgress(fs, path)));
  const loads = [own, ...others];
  return {
    progress: own.progress,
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

/** Before `notBefore` the run sends and writes nothing, except a broken lock's record (AD-8). */
export async function deferIfPaused<Entry extends CuratedEntry>(
  context: RunContext<Entry>,
  { notBefore: latest, faults }: Pick<PenaltyMemory, 'notBefore' | 'faults'>,
): Promise<ChunkOutcome | undefined> {
  const { fs, clock } = context.ports;
  if (latest === undefined || !isBefore(clock.now(), latest.until)) {
    return undefined;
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
