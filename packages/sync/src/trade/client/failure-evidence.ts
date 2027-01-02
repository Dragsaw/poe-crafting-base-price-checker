// The console line of an answer that is no success or that the caller cannot read, and of a request with no answer.
// A settling search, an ended login and a 429 have their own lines.

import type { HttpResponse } from '@poe/contracts';

import { describeEvidence, legOf } from './auth-evidence.ts';
import { logRedacted, redactedEvidence } from './governor-context.ts';
import type { GovernorContext } from './governor-context.ts';
import { errorNameOf, evidenceOf } from './session-cookie.ts';

// The runbook searches the journal for other phrases. This text must match none of them.
const PREFIX = 'sync: the trade API gave no usable answer:';

/** A system or undici code, such as `ECONNRESET`: every network failure has the same error name. */
const CAUSE_CODE = /^[A-Z][A-Z0-9_]*$/;

function causeCodeOf(error: unknown): string | undefined {
  const cause = error instanceof Error ? error.cause : undefined;
  const code = typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : undefined;
  return typeof code === 'string' && CAUSE_CODE.test(code) ? code : undefined;
}

export function noteFailedAnswer(context: GovernorContext, lane: string, response: HttpResponse): void {
  const leg = legOf(lane);
  const evidence =
    context.auth === undefined ? describeEvidence(leg, response) : evidenceOf(context.auth.holder, leg, response);
  logRedacted(context, `${PREFIX} ${evidence}`);
}

/** Never the error's message: it may quote the request. */
export function noteMissingAnswer(context: GovernorContext, lane: string, error: unknown): void {
  const code = causeCodeOf(error);
  const suffix = code === undefined ? '' : ` code=${code}`;
  const evidence = `error=${errorNameOf(error)}${suffix}`;
  logRedacted(context, `${PREFIX} leg=${legOf(lane)} ${redactedEvidence(context, evidence)}`);
}
