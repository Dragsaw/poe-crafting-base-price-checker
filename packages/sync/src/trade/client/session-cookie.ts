import type { HttpResponse } from '@poe/contracts';

import type { TradeGovernorAuth, TradeRequest, TradeYieldResult } from '../client.ts';
import { LOST_LOGIN_PAUSE_MS } from '../auth-settle.ts';
import { SEARCH_LANE } from '../endpoints.ts';
import { invalidRequestsFor, isSuccess } from '../invalid-requests.ts';
import { rateLimitPolicyOf, ruleNameCount } from '../rate-limit-headers.ts';
import { describeEvidence, legOf, parsedJson } from './auth-evidence.ts';
import { fold, logRedacted, redactedEvidence } from './governor-context.ts';
import type { FoldedResponse, GovernorContext, IssuedExchange } from './governor-context.ts';
import { laneDecision, resetPacingState } from './pacing-state.ts';
import { headersFor, laneOf } from './request-shape.ts';
import { TOO_MANY_REQUESTS } from './yield-penalty.ts';

type AuthHolder = TradeGovernorAuth['holder'];

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
/** Cloudflare sets it on an answer of its own, so the trade API never saw the cookie. */
const CHALLENGE_HEADER = 'cf-mitigated';

/** The one liveness test (AD-30, GM-71): an answer to a live cookie names more than one rule. */
function isElevated(response: HttpResponse): boolean {
  return ruleNameCount(response.headers) > 1;
}

function isRefused({ status }: HttpResponse): boolean {
  return status === UNAUTHORIZED || status === FORBIDDEN;
}

// Another policy than the settling answer's is held to 401 and 403 only: its rule count proves
// nothing, and nor does an answer that names no rule. A 429, a 5xx and another 4xx are no downgrade.
function isDowngrade(holder: AuthHolder, response: HttpResponse): boolean {
  return (
    isRefused(response) ||
    (isSuccess(response.status) &&
      rateLimitPolicyOf(response.headers) === holder.livePolicy &&
      ruleNameCount(response.headers) > 0 &&
      !isElevated(response))
  );
}

// Scrubbed before `describeEvidence` cuts the body, so the cut cannot split a cookie form.
export function evidenceOf(
  holder: AuthHolder,
  leg: string,
  response: HttpResponse,
): string {
  const scrubbed: HttpResponse = {
    status: response.status,
    headers: Object.fromEntries(
      Object.entries(response.headers).map(([name, value]) => [name, holder.redactEvidence(value)]),
    ),
    // The line shows only a number of a whole JSON body. A redaction could break the JSON, and then the line shows the text.
    body: parsedJson(response.body).ok ? response.body : holder.redactEvidence(response.body),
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
  retryAfterMs: number,
): TradeYieldResult {
  return {
    kind: 'yield',
    lane: issued.lane,
    policy,
    waitedMs: issued.waitedMs,
    skips: parsed.skips,
    invalidRequests: invalidRequestsFor(context.invalidRequests, policy),
    retryAfterMs,
    reason: 'session-expired',
  };
}

// The authenticated readings go. An answer with the logged-out rules keeps its own: on the search
// lane it names the count, so the pause is its pace. Without it the count is unknown.
function loseLogin(context: GovernorContext, issued: IssuedExchange, folded: FoldedResponse): TradeYieldResult {
  resetPacingState(context.pacing);
  if (!isElevated(issued.response)) {
    fold(context, issued.lane, undefined, issued.response);
  }
  const { delayMs } = laneDecision(context.pacing, SEARCH_LANE, context.clock.now(), true);
  return sessionExpiredYield(context, issued, folded, delayMs > 0 ? delayMs : LOST_LOGIN_PAUSE_MS);
}

function isChallenge({ status, headers }: HttpResponse): boolean {
  return status === FORBIDDEN && Object.keys(headers).some((name) => name.toLowerCase() === CHALLENGE_HEADER);
}

/** Evidence without a verdict: the state is unsettled. */
function noteOpenLogin(context: GovernorContext, evidence: string): void {
  logRedacted(context, `sync: the login check is still open: ${evidence}`);
}

export function errorNameOf(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

/** A settling search with no answer. Only the error's class: its message may quote the request. */
export function noteUnansweredLogin(context: GovernorContext, error: unknown): void {
  const evidence = redactedEvidence(context, `error=${errorNameOf(error)}`);
  noteOpenLogin(context, `leg=probe ${evidence}`);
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
  const evidence = evidenceOf(holder, 'probe', response);
  if (isRefused(response)) {
    context.isCookieDropped = true;
    holder.settle('probe-rejected', evidence);
    return loseLogin(context, issued, folded);
  }
  if (isSuccess(response.status) && ruleNameCount(response.headers) > 0) {
    holder.rememberLivePolicy(rateLimitPolicyOf(response.headers));
    holder.settle(isElevated(response) ? 'authenticated' : 'not-elevated', evidence);
  } else if (response.status !== TOO_MANY_REQUESTS) {
    // A 429 has its own line.
    noteOpenLogin(context, evidence);
  }
  return undefined;
}

/** The yield of an answer that ends the session's login, or of a forgiven challenge (AD-30). */
export function sessionYield(
  context: GovernorContext,
  issued: IssuedExchange,
  folded: FoldedResponse,
): TradeYieldResult | undefined {
  const { auth } = context;
  if (auth === undefined || !issued.isWithCookie) {
    return undefined;
  }
  if (isChallenge(issued.response) && auth.holder.isFirstChallenge(context.clock.now())) {
    noteOpenLogin(context, evidenceOf(auth.holder, issued.isSettling ? 'probe' : legOf(issued.lane), issued.response));
    return sessionExpiredYield(context, issued, folded, LOST_LOGIN_PAUSE_MS);
  }
  if (issued.isSettling) {
    return settleSession(context, auth, issued, folded);
  }
  if (!isDowngrade(auth.holder, issued.response)) {
    return undefined;
  }
  context.isCookieDropped = true;
  auth.holder.expire(evidenceOf(auth.holder, legOf(issued.lane), issued.response));
  return loseLogin(context, issued, folded);
}
