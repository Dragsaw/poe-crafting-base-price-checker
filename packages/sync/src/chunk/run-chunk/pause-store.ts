import { parseEnvelope, SYNC_PROGRESS_SCHEMA_VERSION, SyncProgressFileSchema } from '@poe/contracts';
import type { ClockPort, FilesystemPort, SyncProgressFile } from '@poe/contracts';

import { DataFileError } from '../../load-data-file.ts';
import { AUTH_HOLD_OFF_MS } from '../../trade/auth-settle.ts';
import { writeArtifact } from '../../write-artifact.ts';
import { STALE_LOCK_AFTER_MS } from '../lock.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { loadEnvelope } from './load-envelope.ts';
import type { RunState } from './run-state.ts';

/** Takes a pause that the progress file did not take (AD-8). `*.lock` is git-ignored. */
export const PAUSE_PATH = 'data/sync.pause.lock';

export interface PauseTimes {
  readonly notBefore?: string;
  readonly authHoldOffUntil?: string;
}

/** The times that no file holds yet. A session owns one object for all its chunks. */
export interface UnsavedPause {
  times: PauseTimes;
  /** A failed write of this process can have cut the pause file off: `times` then replace its stand-ins. */
  isPauseFileCut: boolean;
}

export function createUnsavedPause(): UnsavedPause {
  return { times: {}, isPauseFileCut: false };
}

/** After a save, or when the run lost its lock. */
export function forgetUnsaved(unsaved: UnsavedPause): void {
  unsaved.times = {};
  unsaved.isPauseFileCut = false;
}

/** The pause file as this run found it, and what the run did to it since. */
export interface PauseFile {
  readonly times: PauseTimes;
  /** It was there, or a write was tried, which can leave a part of a file. */
  isPresent: boolean;
  /** It holds the pause of this run. */
  isCurrent: boolean;
}

interface PauseSaveContext {
  readonly ports: { readonly fs: FilesystemPort; readonly clock: ClockPort };
  readonly log: (line: string) => void;
  readonly unsaved: UnsavedPause;
  /** `undefined` when it could not be read: it is then not replaced and not deleted. */
  readonly pauseFile: PauseFile | undefined;
}

export function laterInstant(first: string | undefined, second: string | undefined): string | undefined {
  if (first === undefined || second === undefined) {
    return first ?? second;
  }
  return Date.parse(second) > Date.parse(first) ? second : first;
}

export function pauseTimes(notBefore: string | undefined, authHoldOffUntil: string | undefined): PauseTimes {
  return {
    ...(notBefore !== undefined && { notBefore }),
    ...(authHoldOffUntil !== undefined && { authHoldOffUntil }),
  };
}

export function laterTimes(first: PauseTimes, second: PauseTimes): PauseTimes {
  return pauseTimes(
    laterInstant(first.notBefore, second.notBefore),
    laterInstant(first.authHoldOffUntil, second.authHoldOffUntil),
  );
}

export function hasLiveTime(times: PauseTimes, now: string): boolean {
  return [times.notBefore, times.authHoldOffUntil].some(
    (until) => until !== undefined && Date.parse(until) > Date.parse(now),
  );
}

function after(instant: string, ms: number): string {
  return new Date(Date.parse(instant) + ms).toISOString();
}

/** A cut-off file was written to save a pause, so it counts as the longest one from its file time. */
async function timesOfUnreadable(fs: FilesystemPort, error: DataFileError): Promise<PauseTimes> {
  const modifiedAt = await fs.lastModifiedAt(PAUSE_PATH);
  if (modifiedAt === undefined) {
    throw error;
  }
  return pauseTimes(after(modifiedAt, STALE_LOCK_AFTER_MS), after(modifiedAt, AUTH_HOLD_OFF_MS));
}

/** With `isCutKnown` the memory holds the exact times, so an unreadable file gives none. */
export async function loadPauseFile(fs: FilesystemPort, isCutKnown: boolean): Promise<PauseFile> {
  try {
    const file = await loadEnvelope(fs, PAUSE_PATH, (data) => parseEnvelope(SyncProgressFileSchema, data));
    return {
      times: file === undefined ? {} : pauseTimes(file.notBefore, file.authHoldOffUntil),
      isPresent: file !== undefined,
      isCurrent: false,
    };
  } catch (error) {
    if (error instanceof DataFileError) {
      const times = isCutKnown ? {} : await timesOfUnreadable(fs, error);
      return { times, isPresent: true, isCurrent: false };
    }
    throw error;
  }
}

/** `true` when the progress file at `path` took the pause. Never throws. */
export async function isProgressWritten(
  { ports, log }: Pick<PauseSaveContext, 'ports' | 'log'>,
  path: string,
  progress: SyncProgressFile,
): Promise<boolean> {
  try {
    await writeArtifact(ports.fs, path, SyncProgressFileSchema, progress);
    return true;
  } catch (error) {
    log(`sync: saving the pause in ${path} failed: ${String(error)}`);
    return false;
  }
}

/** The fallback after a failed progress write. Never throws: after a fault the times stay in memory. */
export async function saveInPauseFile(context: PauseSaveContext, times: PauseTimes): Promise<void> {
  const { ports, log, unsaved, pauseFile } = context;
  if (pauseFile?.isCurrent === true || !hasLiveTime(times, ports.clock.now())) {
    return;
  }
  // Both files can be damaged from here on, so the memory needs the times that they carried too.
  unsaved.times = laterTimes(pauseFile?.times ?? {}, times);
  if (pauseFile === undefined) {
    return;
  }
  pauseFile.isPresent = true;
  try {
    await writeArtifact(ports.fs, PAUSE_PATH, SyncProgressFileSchema, {
      schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION,
      completed: [],
      ...unsaved.times,
    });
    pauseFile.isCurrent = true;
    forgetUnsaved(unsaved);
  } catch (error) {
    unsaved.isPauseFileCut = true;
    log(`sync: saving the pause in ${PAUSE_PATH} failed: ${String(error)}`);
  }
}

/** After a progress write that carries both times. A file that stays only repeats them. */
export async function dropSavedPause({ ports, log, unsaved, pauseFile }: PauseSaveContext): Promise<void> {
  forgetUnsaved(unsaved);
  if (pauseFile?.isPresent !== true) {
    return;
  }
  try {
    await ports.fs.deleteFile(PAUSE_PATH);
  } catch (error) {
    log(`sync: deleting ${PAUSE_PATH} failed: ${String(error)}`);
  }
}

/** Called before each step that can throw, so neither the failure path nor a session loses the pause. */
export function notePause<Entry extends CuratedEntry>(state: RunState<Entry>, until?: string): void {
  const { ports, unsaved } = state;
  state.until = until ?? state.until;
  if (ports.auth?.pendingHoldOff() === 'write') {
    state.holdOffUntil ??= after(ports.clock.now(), AUTH_HOLD_OFF_MS);
  }
  unsaved.times = pauseTimes(
    state.until ?? unsaved.times.notBefore,
    state.holdOffUntil ?? unsaved.times.authHoldOffUntil,
  );
}
