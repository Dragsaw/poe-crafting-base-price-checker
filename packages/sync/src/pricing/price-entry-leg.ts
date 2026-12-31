import type { DatasetEntry } from '@poe/contracts';

import type { StepResult } from '../chunk/run-chunk.ts';
import { penaltyRetryAfterMs } from '../trade/client.ts';
import type { TradeResult } from '../trade/client.ts';
import { isTransportFailure } from '../trade/transport-failure.ts';

type Leg =
  | { readonly kind: 'answered'; readonly result: Extract<TradeResult, { kind: 'response' }> }
  | {
      readonly kind: 'yield';
      /** Set on a `429` and on a lost login: the delay the client's yield carried. */
      readonly retryAfterMs?: number;
      /** AD-30's lost login: read as a request with no answer. */
      readonly sessionExpired?: true;
    }
  | { readonly kind: 'malformed'; readonly status: number };

/** The step's yield, carrying the leg's `retryAfterMs` where it has one. */
export function yieldedWith(
  leg: Extract<Leg, { kind: 'yield' }>,
  entry: DatasetEntry,
): Extract<StepResult, { kind: 'yielded' }> {
  return {
    kind: 'yielded',
    entry,
    ...(leg.retryAfterMs !== undefined && { retryAfterMs: leg.retryAfterMs }),
    ...((leg.sessionExpired === true) && { sessionExpired: true }),
  };
}

const SERVER_ERROR = 500;

/** A timeout or a lost connection yields as a 429 and a 5xx do: server trouble stops the chunk. */
export async function sendLeg(send: () => Promise<TradeResult>): Promise<Leg> {
  let result: TradeResult;
  try {
    result = await send();
  } catch (error) {
    if (isTransportFailure(error)) {
      return { kind: 'yield' };
    }
    throw error;
  }
  if (result.kind === 'yield') {
    if (result.reason === 'session-expired') {
      // The answer is discarded: AD-9's request with no answer.
      return { kind: 'yield', sessionExpired: true, retryAfterMs: result.retryAfterMs };
    }
    const retryAfterMs = penaltyRetryAfterMs(result);
    return retryAfterMs === undefined ? { kind: 'yield' } : { kind: 'yield', retryAfterMs };
  }
  const { status } = result.response;
  if (status >= SERVER_ERROR) {
    return { kind: 'yield' };
  }
  return status < 200 || status >= 300 ? { kind: 'malformed', status } : { kind: 'answered', result };
}

export interface SearchAnswer {
  readonly id: string;
  readonly result: readonly string[];
}

export interface Listing {
  readonly amount: number;
  readonly currency: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

export function parseSearchAnswer(body: string): SearchAnswer | undefined {
  const data = parseJson(body);
  if (!isRecord(data)) {
    return undefined;
  }
  const { id, result } = data;
  if (typeof id !== 'string' || id === '' || !Array.isArray(result)) {
    return undefined;
  }
  return result.every((item): item is string => typeof item === 'string') ? { id, result } : undefined;
}

/** A `null` result or a listing with no readable price is not counted in `sampleSize`. */
function listingOf(item: unknown): Listing | undefined {
  if (!isRecord(item) || !isRecord(item['listing'])) {
    return undefined;
  }
  const price = item['listing']['price'];
  if (!isRecord(price)) {
    return undefined;
  }
  const { amount, currency } = price;
  const isReadable =
    typeof amount === 'number' && typeof currency === 'string' && currency !== '' && Number.isFinite(amount) && amount > 0;
  return isReadable ? { amount, currency } : undefined;
}

export function parseListings(body: string): Listing[] | undefined {
  const data = parseJson(body);
  if (!isRecord(data) || !Array.isArray(data['result'])) {
    return undefined;
  }
  const items: unknown[] = data['result'];
  return items.flatMap((item) => listingOf(item) ?? []);
}
