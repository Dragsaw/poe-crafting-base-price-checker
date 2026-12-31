import { SyncProgressFileSchema } from '@poe/contracts';
import type { FilesystemPort, SyncLock, SyncProgressFile } from '@poe/contracts';

import { AUTH_HOLD_OFF_MS } from '../../trade/auth-settle.ts';
import { writeArtifact } from '../../write-artifact.ts';
import { isLockHeld } from '../lock.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import type { RunState } from './run-state.ts';

export interface PauseTimes {
  readonly notBefore?: string;
  readonly authHoldOffUntil?: string;
}

/** The times that no file holds yet. A session owns one object for all its chunks. */
export interface UnsavedPause {
  times: PauseTimes;
  /** The last league check got no answer. A failed write hides that yield from the session. */
  isLeagueCheckDue: boolean;
}

export function createUnsavedPause(): UnsavedPause {
  return { times: {}, isLeagueCheckDue: false };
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

function isLive(until: string | undefined, now: string): boolean {
  return until !== undefined && Date.parse(until) > Date.parse(now);
}

export function hasLiveTime({ notBefore, authHoldOffUntil }: PauseTimes, now: string): boolean {
  return isLive(notBefore, now) || isLive(authHoldOffUntil, now);
}

interface LogContext {
  readonly ports: { readonly fs: FilesystemPort };
  readonly log: (line: string) => void;
}

/** `true` when the progress file at `path` took the pause. Never throws. */
export async function isPauseWritten(
  { ports, log }: LogContext,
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

/** `false` too when the lock cannot be read: the pause then stays in memory. */
export async function isStillMine({ ports, log, mine }: LogContext & { readonly mine: SyncLock }): Promise<boolean> {
  try {
    return await isLockHeld(ports.fs, mine);
  } catch (error) {
    log(`sync: reading the lock failed: ${String(error)}`);
    return false;
  }
}

/** Called before each step that can throw, so neither the failure path nor a session loses the pause. */
export function notePause<Entry extends CuratedEntry>(state: RunState<Entry>, until?: string): void {
  const { ports, unsaved } = state;
  const now = ports.clock.now();
  const remembered = unsaved.times.authHoldOffUntil;
  state.until = until ?? state.until;
  if (ports.auth?.pendingHoldOff() === 'write') {
    // The first instant stays: a disk that keeps failing must not move the hold-off.
    state.holdOffUntil ??= isLive(remembered, now)
      ? remembered
      : new Date(Date.parse(now) + AUTH_HOLD_OFF_MS).toISOString();
  }
  unsaved.times = pauseTimes(state.until ?? unsaved.times.notBefore, state.holdOffUntil ?? remembered);
}
