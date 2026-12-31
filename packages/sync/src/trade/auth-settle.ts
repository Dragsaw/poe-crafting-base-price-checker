// What the auth holder tells its listeners when it settles (AD-30). Apart from the holder, so a
// listener or the progress write needs no import of the holder, which owns the cookie value.

/** The reasons, verbatim: the console prints them as identifiers. */
export type SessionAuthReason =
  | 'absent'
  | 'malformed'
  | 'held-off'
  | 'not-elevated'
  | 'probe-rejected'
  | 'not-probed'
  | 'expired';

/**
 * What the next progress write does with `authHoldOffUntil`; none carries it forward. `mark` sets it
 * to the instant of the write: it holds nothing off, and records a first challenge (AD-30).
 */
export type HoldOffAction = 'write' | 'mark' | 'clear';

/** How long a failed session cookie is held off (AD-30). */
export const AUTH_HOLD_OFF_MS = 24 * 60 * 60 * 1000;

/** One hold-off interval: for so long a challenge counts against the next one. */
export function isRecent(atMs: number | undefined, nowMs: number): boolean {
  return atMs !== undefined && nowMs - atMs < AUTH_HOLD_OFF_MS;
}

/**
 * The record of a challenge, in the field of a hold-off: without milliseconds, which a hold-off
 * always has. A field of its own would stop an older version, because the file is strict (AD-30).
 */
export function challengeRecordOf(now: string): string {
  return `${new Date(now).toISOString().slice(0, -'.000Z'.length)}Z`;
}

export function isChallengeRecord(time: string): boolean {
  return /:\d{2}Z$/.test(time);
}

export function isActiveHoldOff(time: string, now: string): boolean {
  return !isChallengeRecord(time) && Date.parse(time) > Date.parse(now);
}

/** The pause after a failed login whose answer does not name the logged-out search count (AD-30). */
export const LOST_LOGIN_PAUSE_MS = 6 * 60 * 60 * 1000;

/** What a settle carries beside its line; `evidence` is already scrubbed. */
export interface SettleRecord {
  readonly outcome: SessionAuthReason | 'authenticated';
  readonly evidence: string | undefined;
}

export type SettleListener = (line: string, record: SettleRecord) => void;
