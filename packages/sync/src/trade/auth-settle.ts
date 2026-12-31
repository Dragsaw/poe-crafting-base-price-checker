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

/** How long a failed session cookie is held off (AD-30). */
export const AUTH_HOLD_OFF_MS = 24 * 60 * 60 * 1000;

/** The pause after a failed login whose answer does not name the logged-out search count (AD-30). */
export const LOST_LOGIN_PAUSE_MS = 6 * 60 * 60 * 1000;

/** What a settle carries beside its line; `evidence` is already scrubbed. */
export interface SettleRecord {
  readonly outcome: SessionAuthReason | 'authenticated';
  readonly evidence: string | undefined;
}

export type SettleListener = (line: string, record: SettleRecord) => void;
