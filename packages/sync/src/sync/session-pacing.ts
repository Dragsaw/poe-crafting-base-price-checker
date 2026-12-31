import type { PacingState } from '../trade/client.ts';
import { laneDecision } from '../trade/client.ts';
import { DATA_LANE, FETCH_LANE, SEARCH_LANE } from '../trade/endpoints.ts';
import { COLD_EVEN_INTERVAL_MS, evenIntervalMs } from '../trade/ledger.ts';
import type { PaceDecision } from '../trade/ledger.ts';

function entryLanes(hasGate: boolean): readonly string[] {
  return hasGate ? [DATA_LANE, SEARCH_LANE, FETCH_LANE] : [SEARCH_LANE, FETCH_LANE];
}

/** The pre-wait before the next chunk: the largest spread delay over the lanes it will spend on. */
export function preWait(pacing: PacingState, now: string, hasGate: boolean): PaceDecision {
  let longest = laneDecision(pacing, SEARCH_LANE, now, true);
  for (const lane of entryLanes(hasGate)) {
    const decision = laneDecision(pacing, lane, now, true);
    if (decision.delayMs > longest.delayMs) {
      longest = decision;
    }
  }
  return longest;
}

/** The tightest even interval over an entry's lanes; an unread policy is the cold interval. */
export function sessionEvenIntervalMs(pacing: PacingState, hasGate: boolean): number {
  return Math.max(
    ...entryLanes(hasGate).map(
      (lane) => evenIntervalMs(pacing.ledger, pacing.lanePolicies.get(lane)) ?? COLD_EVEN_INTERVAL_MS,
    ),
  );
}
