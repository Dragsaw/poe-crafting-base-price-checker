import type { HttpResponse } from '@poe/contracts';

import type { TradeGovernorAuth, TradeRequest, TradeYieldResult } from '../client.ts';
import { SEARCH_LANE } from '../endpoints.ts';
import { invalidRequestsFor, isSuccess } from '../invalid-requests.ts';
import { rateLimitPolicyOf, ruleNameCount } from '../rate-limit-headers.ts';
import { describeEvidence, legOf } from './auth-evidence.ts';
import { fold } from './governor-context.ts';
import type { FoldedResponse, GovernorContext, IssuedExchange } from './governor-context.ts';
import { resetPacingState } from './pacing-state.ts';
import { headersFor, laneOf } from './request-shape.ts';

type AuthHolder = TradeGovernorAuth['holder'];

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;

/** The one liveness test (AD-30, GM-71): an answer to a live cookie names more than one rule. */
function isElevated(response: HttpResponse): boolean {
  return ruleNameCount(response.headers) > 1;
}

function isRefused({ status }: HttpResponse): boolean {
  return status === UNAUTHORIZED || status === FORBIDDEN;
}

// A Cloudflare 403 counts too. Another policy than the settling answer's is held to 401 and 403
// only: its rule count proves nothing. A 429, a 5xx and another 4xx are no downgrade.
function isDowngrade(holder: AuthHolder, response: HttpResponse): boolean {
  return (
    isRefused(response) ||
    (isSuccess(response.status) &&
      rateLimitPolicyOf(response.headers) === holder.livePolicy &&
      !isElevated(response))
  );
}

// Scrubbed before `describeEvidence` cuts the body, so the cut cannot split a cookie form.
function evidenceOf(
  holder: AuthHolder,
  leg: string,
  response: HttpResponse,
): string {
  const scrubbed: HttpResponse = {
    status: response.status,
    headers: holder.redact({ ...response.headers }),
    body: holder.redact(response.body),
  };
  return describeEvidence(leg, scrubbed);
}

/** The standing headers, plus the cookie on a marked request that carries it (AD-30). */
export function outboundHeaders(
  context: GovernorContext,
  request: TradeRequest,
  hasCookie: boolean,
): Record<string, string> {
  const headers = headersFor(request, context.userAgent);
  return hasCookie && context.auth !== undefined ? context.auth.holder.withCookie(headers) : headers;
}

/** Only a search settles the state (AD-30): until one has, a fetch goes without the cookie. */
export function isSettlingSearch(context: GovernorContext, request: TradeRequest): boolean {
  return request.cookieEligible === true && context.auth?.holder.canProbe === true && laneOf(request) === SEARCH_LANE;
}

export function shouldCarryCookie(context: GovernorContext, request: TradeRequest): boolean {
  return (
    !context.isCookieDropped && request.cookieEligible === true && context.auth?.holder.isAuthenticated === true
  );
}

function sessionExpiredYield(
  context: GovernorContext,
  issued: IssuedExchange,
  { parsed, policy }: FoldedResponse,
): TradeYieldResult {
  return {
    kind: 'yield',
    lane: issued.lane,
    policy,
    waitedMs: issued.waitedMs,
    skips: parsed.skips,
    invalidRequests: invalidRequestsFor(context.invalidRequests, policy),
    retryAfterMs: 0,
    reason: 'session-expired',
  };
}

// The verdict on a settling search. A 2xx is also the entry's answer, so only a refusal yields.
// A 2xx that names no rule, a 429, a 5xx and another 4xx prove nothing: the next search carries
// the cookie again.
function settleSession(
  context: GovernorContext,
  { holder }: TradeGovernorAuth,
  issued: IssuedExchange,
  folded: FoldedResponse,
): TradeYieldResult | undefined {
  const { response } = issued;
  if (isRefused(response)) {
    holder.settle('probe-rejected', evidenceOf(holder, 'probe', response));
    return sessionExpiredYield(context, issued, folded);
  }
  if (isSuccess(response.status) && ruleNameCount(response.headers) > 0) {
    holder.rememberLivePolicy(rateLimitPolicyOf(response.headers));
    holder.settle(isElevated(response) ? 'authenticated' : 'not-elevated', evidenceOf(holder, 'probe', response));
  }
  return undefined;
}

// Drop the cookie, settle the holder `expired`, yield. The authenticated readings go, and the
// downgrading answer's own reading stays: it is the count the next logged-out search is paced on.
function expireSession(
  context: GovernorContext,
  auth: TradeGovernorAuth,
  issued: IssuedExchange,
  folded: FoldedResponse,
): TradeYieldResult {
  context.isCookieDropped = true;
  resetPacingState(context.pacing);
  fold(context, issued.lane, undefined, issued.response);
  auth.holder.expire(evidenceOf(auth.holder, legOf(issued.lane), issued.response));
  return sessionExpiredYield(context, issued, folded);
}

/** The yield of an answer that ends the session's login, after the holder has settled on it. */
export function sessionYield(
  context: GovernorContext,
  issued: IssuedExchange,
  folded: FoldedResponse,
): TradeYieldResult | undefined {
  const { auth } = context;
  if (auth === undefined || !issued.isWithCookie) {
    return undefined;
  }
  if (issued.isSettling) {
    return settleSession(context, auth, issued, folded);
  }
  return isDowngrade(auth.holder, issued.response) ? expireSession(context, auth, issued, folded) : undefined;
}
