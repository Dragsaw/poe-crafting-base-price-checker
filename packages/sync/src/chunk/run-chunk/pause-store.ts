import { SyncProgressFileSchema } from '@poe/contracts';
import type { FilesystemPort, SyncLock, SyncProgressFile } from '@poe/contracts';

import { AUTH_HOLD_OFF_MS, challengeRecordOf, isActiveHoldOff, isChallengeRecord, isRecent } from '../../trade/auth-settle.ts';
import type { HoldOffAction } from '../../trade/auth-settle.ts';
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
  /** A league check was sent and has not passed: an error does not tell the session so. */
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

/** An active hold-off wins over a challenge record that is later than a clock behind (AD-30). */
export function decidingHoldOff(first: string | undefined, second: string | undefined, now: string): string | undefined {
  const active = [first, second].filter((time) => time !== undefined && isActiveHoldOff(time, now));
  return active.length === 1 ? active[0] : laterInstant(first, second);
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

/** `write` and `mark` set `authHoldOffUntil`; `clear` removes it. */
export function isHoldOffSet(action: HoldOffAction | undefined): action is 'write' | 'mark' {
  return action === 'write' || action === 'mark';
}

/** The first instant stays: a disk that keeps failing must not move the time. */
function holdOffInstant(action: 'write' | 'mark', remembered: string | undefined, now: string): string {
  const isRecord = remembered !== undefined && isChallengeRecord(remembered);
  if (action === 'mark') {
    return isRecord && isRecent(Date.parse(remembered), Date.parse(now)) ? remembered : challengeRecordOf(now);
  }
  return remembered !== undefined && isActiveHoldOff(remembered, now)
    ? remembered
    : new Date(Date.parse(now) + AUTH_HOLD_OFF_MS).toISOString();
}

/** Called before each step that can throw, so neither the failure path nor a session loses the pause. */
export function notePause<Entry extends CuratedEntry>(state: RunState<Entry>, until?: string): void {
  const { ports, unsaved } = state;
  const now = ports.clock.now();
  const action = ports.auth?.pendingHoldOff();
  // A live login ends a time that no file holds yet.
  const remembered = action === 'clear' ? undefined : unsaved.times.authHoldOffUntil;
  state.until = until ?? state.until;
  if (isHoldOffSet(action)) {
    state.holdOffUntil ??= holdOffInstant(action, remembered, now);
  }
  unsaved.times = pauseTimes(state.until ?? unsaved.times.notBefore, state.holdOffUntil ?? remembered);
}
