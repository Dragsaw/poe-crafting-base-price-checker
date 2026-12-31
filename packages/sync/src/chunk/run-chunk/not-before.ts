import { COLD_EVEN_INTERVAL_MS } from '../../trade/ledger.ts';
import { STALE_LOCK_AFTER_MS } from '../lock.ts';

/** The two `notBefore` formulas, capped at `staleLockAfter` (a crashed run's lock); a named wait can be too short (AD-8). */
export function notBeforeAfter429(now: string, retryAfterMs: number): string {
  return new Date(Date.parse(now) + Math.min(Math.max(retryAfterMs, COLD_EVEN_INTERVAL_MS), STALE_LOCK_AFTER_MS)).toISOString();
}

export function notBeforeAfterAbort(now: string): string {
  return new Date(Date.parse(now) + STALE_LOCK_AFTER_MS).toISOString();
}
