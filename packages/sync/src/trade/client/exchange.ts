import type { HttpPort, HttpResponse } from '@poe/contracts';

import type { TradeRequest, TradeResult, TradeYieldResult } from '../client.ts';
import { countInvalidRequest, invalidRequestsFor, isInvalidRequest, isSuccess, isThresholdReached } from '../invalid-requests.ts';
import { describe429 } from './describe-429.ts';
import { noteFailedAnswer, noteMissingAnswer } from './failure-evidence.ts';
import { fold, logRedacted, paceLane, readingFor, redactedEvidence } from './governor-context.ts';
import type { GovernorContext, IssuedExchange } from './governor-context.ts';
import { remainingAllowance } from './remaining-allowance.ts';
import { laneOf } from './request-shape.ts';
import {
  isSettlingSearch,
  noteUnansweredLogin,
  outboundHeaders,
  sessionYield,
  shouldCarryCookie,
} from './session-cookie.ts';
import { penaltyOf, TOO_MANY_REQUESTS } from './yield-penalty.ts';
import type { YieldPenalty } from './yield-penalty.ts';

// Nothing is sent on a reached threshold. It is checked before the wait, because waiting does not
// clear it and passing it revokes access.
function refusalOf(context: GovernorContext, policy: string | undefined): YieldPenalty | undefined {
  return isThresholdReached(context.invalidRequests, policy, context.invalidRequestThreshold)
    ? { retryAfterMs: 0, reason: 'invalid-request-threshold' }
    : undefined;
}

function refusalYield(
  context: GovernorContext,
  lane: string,
  knownPolicy: string | undefined,
): TradeYieldResult | undefined {
  const refusal = refusalOf(context, knownPolicy);
  if (refusal === undefined) {
    return undefined;
  }
  return {
    kind: 'yield',
    lane,
    policy: knownPolicy,
    waitedMs: 0,
    skips: [],
    invalidRequests: invalidRequestsFor(context.invalidRequests, knownPolicy),
    retryAfterMs: refusal.retryAfterMs,
    reason: refusal.reason,
  };
}

function isUsable({ response, isReadable }: IssuedExchange): boolean {
  return isSuccess(response.status) && isReadable?.(response.body) !== false;
}

/** Folds the answer into the ledger, then makes a downgrade yield, a `429` yield or a response. */
function settleAnswer(context: GovernorContext, issued: IssuedExchange): TradeResult {
  const { lane, knownPolicy, waitedMs, pacedOn, response } = issued;
  const folded = fold(context, lane, knownPolicy, response);
  const { parsed, respondedAt, policy } = folded;
  if (isSuccess(response.status)) {
    context.pacing.unnamedRefusals.delete(lane);
  }
  const ended = sessionYield(context, issued, folded);
  if (ended !== undefined) {
    return ended;
  }
  if (isInvalidRequest(response.status)) {
    context.invalidRequests = countInvalidRequest(context.invalidRequests, policy);
  }
  const remaining = remainingAllowance(parsed);
  const common = {
    lane,
    policy,
    waitedMs,
    skips: parsed.skips,
    invalidRequests: invalidRequestsFor(context.invalidRequests, policy),
    ...(remaining !== undefined && { remaining }),
  };
  if (response.status !== TOO_MANY_REQUESTS) {
    if (!issued.isSettling && !isUsable(issued)) {
      noteFailedAnswer(context, lane, response);
    }
    return { kind: 'response', ...common, response };
  }
  const detail = redactedEvidence(context, describe429({ policy, waitedMs }, response.headers, pacedOn));
  logRedacted(context, `sync: the trade API answered 429 at ${respondedAt} on lane ${lane} ${detail}`);
  return { kind: 'yield', ...common, response, ...penaltyOf(context.pacing, lane, response, folded) };
}

export async function runExchange(context: GovernorContext, http: HttpPort, request: TradeRequest): Promise<TradeResult> {
  const lane = laneOf(request);
  const knownPolicy = context.pacing.lanePolicies.get(lane);
  const refusal = refusalYield(context, lane, knownPolicy);
  if (refusal !== undefined) {
    return refusal;
  }

  const waitedMs = await paceLane(context, lane);
  const pacedOn = readingFor(context.pacing, knownPolicy);
  const isSettling = isSettlingSearch(context, request);
  const isWithCookie = isSettling || shouldCarryCookie(context, request);
  // Its own counted port: the report's `session-probe` figure is the one trace (AD-12).
  const port = isSettling && context.auth !== undefined ? context.auth.probe : http;
  let response: HttpResponse;
  try {
    response = await port.send({
      method: request.method,
      url: request.url,
      headers: outboundHeaders(context, request, isWithCookie),
      body: request.body,
    });
  } catch (error) {
    if (isSettling) {
      noteUnansweredLogin(context, error);
    } else {
      noteMissingAnswer(context, lane, error);
    }
    throw error;
  }

  const { isReadable } = request;
  return settleAnswer(context, { lane, knownPolicy, waitedMs, pacedOn, isWithCookie, isSettling, isReadable, response });
}
