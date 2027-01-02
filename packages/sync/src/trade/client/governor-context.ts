import type { ClockPort, HttpResponse } from '@poe/contracts';

import type { TradeGovernorAuth, TradeRequest } from '../client.ts';
import type { InvalidRequestCounts } from '../invalid-requests.ts';
import type { PolicyObservation } from '../ledger.ts';
import { recordObservation } from '../ledger.ts';
import { parseRateLimitHeaders } from '../rate-limit-headers.ts';
import type { RateLimitHeaders } from '../rate-limit-headers.ts';
import { describePace, LONG_WAIT_MS } from './describe-pace.ts';
import { laneDecision } from './pacing-state.ts';
import type { PacingState } from './pacing-state.ts';

// Bounds a map whose key space is the caller's; least recently used goes first.
const MAX_REMEMBERED_LANES = 64;

/** The governor's injected effects and its mutable state, shared by the functions of `client/`. */
export interface GovernorContext {
  readonly clock: ClockPort;
  readonly wait: (ms: number) => Promise<void>;
  readonly userAgent: string;
  readonly invalidRequestThreshold: number | undefined;
  readonly log: ((line: string) => void) | undefined;
  readonly auth: TradeGovernorAuth | undefined;
  readonly isSpread: boolean;
  readonly pacing: PacingState;
  /** Per governor: a count shared across chunks would refuse a policy for the whole session. */
  invalidRequests: InvalidRequestCounts;
  /** Set before the holder hears of a downgrade, so the cookie is dropped first. */
  isCookieDropped: boolean;
}

/** What a settled answer needs from the request that produced it. */
export interface IssuedExchange {
  readonly lane: string;
  readonly knownPolicy: string | undefined;
  readonly waitedMs: number;
  /** The reading the wait was paced on, kept for a `429`'s operator line. */
  readonly pacedOn: PolicyObservation | undefined;
  readonly isWithCookie: boolean;
  /** Its answer settles the auth holder (AD-30). */
  readonly isSettling: boolean;
  readonly isReadable: TradeRequest['isReadable'];
  readonly response: HttpResponse;
}

export interface FoldedResponse {
  readonly parsed: RateLimitHeaders;
  readonly respondedAt: string;
  readonly policy: string | undefined;
}

function rememberPolicy(pacing: PacingState, lane: string, policy: string): void {
  const { lanePolicies } = pacing;
  // Delete-then-set moves the lane to the end of insertion order, so eviction drops the least
  // recently used.
  lanePolicies.delete(lane);
  lanePolicies.set(lane, policy);
  while (lanePolicies.size > MAX_REMEMBERED_LANES) {
    const oldest = lanePolicies.keys().next();
    if (oldest.done === true) {
      break;
    }
    lanePolicies.delete(oldest.value);
  }
}

/** For a line with server text, such as a rule name or a header: it can echo the cookie. */
export function logRedacted({ log, auth }: GovernorContext, line: string): void {
  log?.(auth === undefined ? line : auth.holder.redact(line));
}

/** For text that can hold a piece of the cookie, and not only the whole value. */
export function redactedEvidence({ auth }: GovernorContext, text: string): string {
  return auth === undefined ? text : auth.holder.redactEvidence(text);
}

// Computed once and waited once: recomputing after the wait would not terminate under a fixed test
// clock, and `send` queues, so only this call's own responses move the ledger.
export async function paceLane(context: GovernorContext, lane: string): Promise<number> {
  const now = context.clock.now();
  const decision = laneDecision(context.pacing, lane, now, context.isSpread);
  const { delayMs } = decision;
  if (delayMs <= 0) {
    return 0;
  }
  if (delayMs > LONG_WAIT_MS) {
    const until = new Date(Date.parse(now) + delayMs).toISOString();
    logRedacted(context, `sync: waiting until ${until} on lane ${lane} (${describePace(decision)})`);
  }
  await context.wait(delayMs);
  return delayMs;
}

export function readingFor(pacing: PacingState, policy: string | undefined): PolicyObservation | undefined {
  return policy === undefined ? undefined : pacing.ledger[policy];
}

/** Folds one response's headers into the ledger and the lane memo. */
export function fold(
  context: GovernorContext,
  lane: string,
  knownPolicy: string | undefined,
  response: HttpResponse,
): FoldedResponse {
  const parsed = parseRateLimitHeaders(response.headers);
  const respondedAt = context.clock.now();
  context.pacing.ledger = recordObservation(context.pacing.ledger, parsed, respondedAt);
  if (parsed.policy !== undefined) {
    rememberPolicy(context.pacing, lane, parsed.policy);
  }
  return { parsed, respondedAt, policy: parsed.policy ?? knownPolicy };
}
