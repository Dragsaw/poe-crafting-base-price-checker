import { STALE_LOCK_AFTER_MS } from '../lock.ts';

/** The two `notBefore` formulas, capped at `staleLockAfter` (a crashed run's lock). */
export function notBeforeAfter429(now: string, retryAfterMs: number): string {
  return new Date(Date.parse(now) + Math.min(retryAfterMs, STALE_LOCK_AFTER_MS)).toISOString();
}

export function notBeforeAfterAbort(now: string): string {
  return new Date(Date.parse(now) + STALE_LOCK_AFTER_MS).toISOString();
}
