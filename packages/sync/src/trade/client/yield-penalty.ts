import type { HttpResponse } from '@poe/contracts';

import { derivedYieldDelayMs, impliedDelayMs } from '../ledger.ts';
import type { RateLimitHeaders } from '../rate-limit-headers.ts';
import type { TradeYieldReason } from '../client.ts';
import type { FoldedResponse } from './governor-context.ts';
import type { PacingState } from './pacing-state.ts';

export const TOO_MANY_REQUESTS = 429;
export const RETRY_AFTER_HEADER = 'retry-after';

const MS_PER_SECOND = 1000;
/** The first pause after a `429` that names no wait (AD-8). */
export const UNNAMED_REFUSAL_PAUSE_MS = 60 * 60 * 1000;

/** `Retry-After` in delta-seconds. A non-integer value is treated as absent. */
const DELTA_SECONDS = /^\d+$/;

export interface YieldPenalty {
  readonly retryAfterMs: number;
  readonly reason: TradeYieldReason;
}

function retryAfterMsOf(headers: Readonly<Record<string, string>>): number | undefined {
  for (const [name, value] of Object.entries(headers)) {
    if (name.toLowerCase() !== RETRY_AFTER_HEADER) {
      continue;
    }
    const trimmed = value.trim();
    if (!DELTA_SECONDS.test(trimmed)) {
      // An HTTP-date form, or garbage: the ledger's own penalty beats a `NaN` the caller guards.
      return undefined;
    }
    const delayMs = Number(trimmed) * MS_PER_SECOND;
    // `Retry-After: 0` counts as absent: a zero-length yield is the tight retry AD-8 forbids.
    return delayMs > 0 ? delayMs : undefined;
  }
  return undefined;
}

/** The wait that the answer itself declares, else its longest penalty or window; `0` when it declares none. */
function declaredWaitMs(parsed: RateLimitHeaders): number {
  const implied = impliedDelayMs(parsed.rules);
  if (implied > 0) {
    return implied;
  }
  const waits = parsed.rules.flatMap((rule) =>
    [...rule.buckets, ...rule.state].map((bucket) => Math.max(bucket.penalty, bucket.seconds)),
  );
  return Math.max(0, ...waits) * MS_PER_SECOND;
}

/** Counts this refusal; `notBefore` caps the doubled pause (AD-8). */
function unnamedPauseMs({ unnamedRefusals }: PacingState, lane: string): number {
  const inRow = (unnamedRefusals.get(lane) ?? 0) + 1;
  unnamedRefusals.set(lane, inRow);
  return UNNAMED_REFUSAL_PAUSE_MS * 2 ** (inRow - 1);
}

/** The delay and the reason a `429` on `lane` yields with. */
export function penaltyOf(
  pacing: PacingState,
  lane: string,
  response: HttpResponse,
  { parsed, policy }: Pick<FoldedResponse, 'parsed' | 'policy'>,
): YieldPenalty {
  const fromHeader = retryAfterMsOf(response.headers);
  if (fromHeader !== undefined) {
    return { retryAfterMs: fromHeader, reason: 'retry-after-header' };
  }
  const derived = derivedYieldDelayMs(pacing.ledger, policy);
  const declared = declaredWaitMs(parsed);
  // An earlier reading does not explain this refusal, so it can only lengthen the pause.
  return {
    retryAfterMs: Math.max(derived, declared > 0 ? declared : unnamedPauseMs(pacing, lane)),
    reason: 'derived-penalty',
  };
}
