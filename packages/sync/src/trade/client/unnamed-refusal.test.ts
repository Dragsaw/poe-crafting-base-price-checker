import { describe, expect, it } from 'vitest';

import { createPacingState, resetPacingState } from '../client.ts';
import { FETCH_LANE, SEARCH_LANE } from '../endpoints.ts';
import { parseRateLimitHeaders } from '../rate-limit-headers.ts';
import { recordObservation } from '../ledger.ts';
import { DATA_URL, harness, NOW, response, SEARCH_URL } from './test-support.ts';
import { penaltyOf, UNNAMED_REFUSAL_PAUSE_MS } from './yield-penalty.ts';

const HOUR_MS = 3_600_000;
const POLICY = 'trade-search-request-limit';

const limited = (limit: string, state: string): Record<string, string> => ({
  'x-rate-limit-policy': POLICY,
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': limit,
  'x-rate-limit-ip-state': state,
});

/** The delay of a 429 with `headers`, after an earlier reading if there is one. */
function delayOf(headers: Record<string, string>, pacing = createPacingState(), lane: string = SEARCH_LANE): number {
  const parsed = parseRateLimitHeaders(headers);
  pacing.ledger = recordObservation(pacing.ledger, parsed, NOW);
  return penaltyOf(pacing, lane, response(429, headers), { parsed, policy: parsed.policy ?? POLICY }).retryAfterMs;
}

function pacingAfter(limit: string, state: string) {
  const pacing = createPacingState();
  pacing.ledger = recordObservation(pacing.ledger, parseRateLimitHeaders(limited(limit, state)), NOW);
  return pacing;
}

describe('the delay of a 429 (AD-8)', () => {
  it('the first pause is one hour', () => {
    expect(UNNAMED_REFUSAL_PAUSE_MS).toBe(HOUR_MS);
  });

  it.each([
    ['no header', {}],
    ['retry-after 0', { 'retry-after': '0' }],
    ['an empty retry-after', { 'retry-after': '' }],
    ['a word', { 'retry-after': 'soon' }],
    ['a date', { 'retry-after': 'Sun, 20 Sep 2026 12:01:00 GMT' }],
    ['a negative number', { 'retry-after': '-5' }],
    ['a rule that is not readable', limited('banana', 'banana')],
    ['a rule with only zeros', limited('0:0:0', '0:0:0')],
  ])('%s names no wait: one hour', (_label, headers) => {
    expect(delayOf(headers)).toBe(HOUR_MS);
  });

  it.each([
    ['retry-after 1', { 'retry-after': '1' }, 1000],
    ['a limit of 0', limited('0:10:60', '1:10:0'), 60_000],
    ['a window alone', limited('5:10:0', '1:10:0'), 10_000],
    ['the second bucket alone', limited('5:0:0,5:10:0', '1:0:0,1:10:0'), 10_000],
    ['the penalty of the state alone', limited('5:0:0', '1:0:45'), 45_000],
    ['a penalty shorter than its window', limited('300:21600:3600', '299:21600:0'), HOUR_MS],
  ])('%s names a wait, which is kept and not counted', (_label, headers, delayMs) => {
    const pacing = createPacingState();

    expect(delayOf(headers, pacing)).toBe(delayMs);
    expect(delayOf({}, pacing)).toBe(HOUR_MS);
  });

  it.each([
    ['a short one does not shorten the pause', '12:4:10', '12:4:0', HOUR_MS],
    ['a longer one lengthens it', '300:21600:7200', '300:21600:0', 2 * HOUR_MS],
  ])('an earlier reading: %s', (_label, limit, state, delayMs) => {
    expect(delayOf({}, pacingAfter(limit, state))).toBe(delayMs);
  });

  it.each([
    ['without a policy header', { 'x-rate-limit-policy': '' }, '300:21600:3600'],
    ['with a bucket that is not full', {}, '299:21600:0'],
  ])('an earlier reading does not shorten the wait of the answer itself: %s', (_label, changed, state) => {
    const headers = Object.fromEntries(
      Object.entries({ ...limited('300:21600:3600', state), ...changed }).filter(([, value]) => value !== ''),
    );
    const pacing = createPacingState();
    const earlier = { 'x-rate-limit-policy': POLICY, 'x-rate-limit-rules': 'Account', 'x-rate-limit-account': '3:5:60', 'x-rate-limit-account-state': '3:5:0' };
    pacing.ledger = recordObservation(pacing.ledger, parseRateLimitHeaders(earlier), NOW);

    expect(delayOf(headers, pacing)).toBe(HOUR_MS);
  });

  it('counts each lane on its own, and a lost login does not end the count', () => {
    const pacing = createPacingState();

    expect(delayOf({}, pacing)).toBe(HOUR_MS);
    expect(delayOf({}, pacing, FETCH_LANE)).toBe(HOUR_MS);
    resetPacingState(pacing);
    expect(delayOf({}, pacing)).toBe(2 * HOUR_MS);
  });
});

describe('what ends the count of a lane (AD-8)', () => {
  it.each([
    ['a 200 on the lane ends it', 200, SEARCH_LANE, HOUR_MS],
    ['a 200 on another lane does not', 200, 'data', 2 * HOUR_MS],
    ['a 503 on the lane does not', 503, SEARCH_LANE, 2 * HOUR_MS],
    ['a 429 that names its wait does not', 429, SEARCH_LANE, 2 * HOUR_MS],
  ])('%s', async (_label, status, lane, delayMs) => {
    const { client } = harness({
      [`POST ${SEARCH_URL}`]: response(429, {}),
      [`GET ${DATA_URL}`]: response(status, status === 429 ? { 'retry-after': '60' } : {}),
    });
    const refused = { method: 'POST', url: SEARCH_URL, lane: SEARCH_LANE } as const;

    expect(await client.send(refused)).toMatchObject({ kind: 'yield', retryAfterMs: HOUR_MS });
    await client.send({ method: 'GET', url: DATA_URL, lane });

    expect(await client.send(refused)).toMatchObject({ kind: 'yield', retryAfterMs: delayMs });
  });
});
