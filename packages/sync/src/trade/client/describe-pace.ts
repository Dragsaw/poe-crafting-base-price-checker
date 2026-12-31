import type { PaceDecision } from '../ledger.ts';

/** A wait above this is printed with its cause, so a silent session is never a paced one. */
export const LONG_WAIT_MS = 2 * 60 * 1000;

/** The cause and the bucket of a wait, for example `spread: <rule> <hits> per <seconds> s, policy <policy>`. */
export function describePace(decision: PaceDecision): string {
  const { rule = '-', bucket, policy = '-' } = decision;
  const limit = bucket === undefined ? '-' : `${String(bucket.hits)} per ${String(bucket.seconds)} s`;
  return `${decision.cause ?? '-'}: ${rule} ${limit}, policy ${policy}`;
}
