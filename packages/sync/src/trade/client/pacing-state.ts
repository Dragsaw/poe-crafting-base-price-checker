import { EMPTY_LEDGER, paceBeforeNext, spreadBeforeNext } from '../ledger.ts';
import type { PaceDecision, RateLimitLedger } from '../ledger.ts';

// Mutable and shared on purpose: the `pnpm sync` session hands one to every chunk's governor
// (AD-8). Invalid-request counts stay per governor.
export interface PacingState {
  ledger: RateLimitLedger;
  /** lane -> the policy that lane's last response was accounted against. */
  readonly lanePolicies: Map<string, string>;
  /** lane -> its `429`s in a row that named no wait (AD-8). A lost login does not end the count. */
  readonly unnamedRefusals: Map<string, number>;
}

export function createPacingState(): PacingState {
  return { ledger: EMPTY_LEDGER, lanePolicies: new Map<string, string>(), unnamedRefusals: new Map<string, number>() };
}

// In place (AD-30), so no authenticated reading paces an unauthenticated request. The ledger
// becomes a new reference, so a caller comparing by reference sees no fresh State reading.
export function resetPacingState(pacing: PacingState): void {
  pacing.ledger = EMPTY_LEDGER;
  pacing.lanePolicies.clear();
}

/** The pace of the next request on `lane`; a lane with no known policy asks nothing. */
export function laneDecision(pacing: PacingState, lane: string, now: string, isSpread: boolean): PaceDecision {
  const policy = pacing.lanePolicies.get(lane);
  const decision = isSpread
    ? spreadBeforeNext(pacing.ledger, policy, now)
    : paceBeforeNext(pacing.ledger, policy, now);
  // Whole milliseconds, rounded up: the clock reads whole milliseconds, so a fractional spread
  // would leave a residue.
  return { ...decision, delayMs: Math.max(0, Math.ceil(decision.delayMs)) };
}

export function laneDelayMs(pacing: PacingState, lane: string, now: string, isSpread: boolean): number {
  return laneDecision(pacing, lane, now, isSpread).delayMs;
}
