import { describe, expect, it } from 'vitest';

import { withEvidence } from '../../test-support/outcome-line.ts';
import { challengeRecordOf, isChallengeRecord, LOST_LOGIN_PAUSE_MS } from '../auth-settle.ts';
import { createSessionAuth, SESSION_COOKIE_ENV_VAR } from '../session-auth.ts';
import { createProbeHarness, NOW, PLAIN_BODY, response } from './test-support.ts';
import type { ProbeOptions } from './test-support.ts';

const POLICY = 'trade-search-request-limit';
const CLEAR = {
  'x-rate-limit-policy': POLICY,
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '5:10:60',
  'x-rate-limit-ip-state': '1:10:0',
};
const LIVE = {
  ...CLEAR,
  'x-rate-limit-rules': 'Ip,Account',
  'x-rate-limit-account': '10:10:60',
  'x-rate-limit-account-state': '1:10:0',
};
const COOKIE_VALUE = 'challenge-value-Q7vXk2pLm9RtYw4Nz8HbJc3FgD6sAe1U';
const CHALLENGE = response(403, { 'cf-mitigated': 'challenge' }, 'wait');
const LIVE_ANSWER = response(200, LIVE, PLAIN_BODY);
const PAUSE = { kind: 'yield', reason: 'session-expired', retryAfterMs: LOST_LOGIN_PAUSE_MS, invalidRequests: 0 };

const harness = (options: ProbeOptions) =>
  createProbeHarness(
    {
      clear: CLEAR,
      live: LIVE,
      holderFor: (onSettle) => createSessionAuth({ [SESSION_COOKIE_ENV_VAR]: COOKIE_VALUE }, { onSettle }),
    },
    options,
  );

/** Settling searches that get `answers` in turn. */
function probing(...answers: readonly (typeof CHALLENGE)[]): NonNullable<ProbeOptions['probe']> {
  let next = 0;
  return () => {
    const answer = answers[next] ?? LIVE_ANSWER;
    next += 1;
    return Promise.resolve(answer);
  };
}

describe('a Cloudflare challenge after a live login (AD-30)', () => {
  it.each(['search', 'fetch'] as const)('on a %s: a pause of 6 h, the mark, and the next search carries the cookie', async (leg) => {
    const h = harness({ cookieAnswer: () => CHALLENGE });
    await h.search();

    expect(await h[leg]()).toMatchObject(PAUSE);
    expect(h.holder.state).toEqual({ kind: 'unsettled' });
    expect(h.holder.pendingHoldOff()).toBe('mark');
    expect(h.logs).toEqual([expect.stringContaining(`sync: the login check is still open: leg=${leg} status=403`)]);
    expect(h.lines).toEqual([withEvidence('authenticated')]);

    await h.search();
    expect(h.sent.map(({ port }) => port)).toEqual(['probe', 'http', 'probe']);
    expect(h.sent.every(({ cookie }) => cookie !== undefined)).toBe(true);
    expect(h.lines).toEqual([withEvidence('authenticated'), withEvidence('authenticated')]);
    expect(h.holder.pendingHoldOff()).toBe('mark');
  });

  it('the next one in a row is the refusal', async () => {
    const h = harness({ probe: probing(LIVE_ANSWER, CHALLENGE), cookieAnswer: () => CHALLENGE });

    await h.search();
    await h.fetch();
    expect(await h.search()).toMatchObject(PAUSE);

    expect(h.lines).toEqual([withEvidence('authenticated'), withEvidence('unauthenticated (probe-rejected)')]);
    expect(h.holder.pendingHoldOff()).toBe('write');
  });

  it('a live login between two challenges does not make the second one a first one', async () => {
    const h = harness({ probe: probing(CHALLENGE, LIVE_ANSWER), cookieAnswer: () => CHALLENGE });

    await h.search();
    await h.search();
    expect(await h.fetch()).toMatchObject(PAUSE);

    expect(h.lines).toEqual([withEvidence('authenticated'), withEvidence('unauthenticated (expired)')]);
    expect(h.holder.pendingHoldOff()).toBe('write');
  });
});

describe('what is no challenge (AD-30)', () => {
  it.each([
    ['a 429', response(429, { 'cf-mitigated': 'challenge', 'retry-after': '30' }), { kind: 'yield', retryAfterMs: 30_000 }],
    ['a 503', response(503, { 'cf-mitigated': 'challenge' }), { kind: 'response' }],
  ])('%s with the header of a challenge keeps its usual meaning', async (_label, answer, expected) => {
    const h = harness({ probe: answer });

    expect(await h.search()).toMatchObject(expected);
    expect(h.holder.pendingHoldOff()).toBeUndefined();
  });

  it('a 2xx under the live policy that names no rule does not end the login', async () => {
    const nameless = response(200, { 'x-rate-limit-policy': POLICY }, PLAIN_BODY);
    const h = harness({ cookieAnswer: () => nameless });

    await h.search();
    expect(await h.search()).toMatchObject({ kind: 'response' });

    expect(h.holder.state).toEqual({ kind: 'authenticated' });
  });

  it('a fetch that throws after a live login writes no line about the login', async () => {
    const h = harness({
      cookieAnswer: () => {
        throw new TypeError('fetch failed');
      },
    });

    await h.search();
    await expect(h.fetch()).rejects.toThrow('fetch failed');

    expect(h.logs).toEqual(['sync: the trade API gave no usable answer: leg=fetch error=TypeError']);
  });
});

describe('one challenge in 24 h (AD-30)', () => {
  it.each([
    ['the record of a challenge 1 h ago', '2026-09-20T11:00:00Z', 'write'],
    ['the record of a challenge 23 h 59 min ago', '2026-09-19T12:01:00Z', 'write'],
    ['the record of a challenge 24 h ago', '2026-09-19T12:00:00Z', 'mark'],
    ['the record of a challenge that is later than the clock', '2026-09-21T02:00:00Z', 'write'],
    ['a hold-off that ended now', NOW, 'mark'],
    ['a hold-off that ended 7 h ago', '2026-09-20T05:00:00.000Z', 'mark'],
  ])('%s, and then a challenge', async (_label, holdOffUntil, action) => {
    const h = harness({ probe: CHALLENGE });
    h.holder.settleHeldOffIfDue(holdOffUntil, NOW);

    await h.search();

    expect(h.holder.pendingHoldOff()).toBe(action);
  });

  it('an old record on disk does not hide the challenge that this process saw', async () => {
    const h = harness({ probe: CHALLENGE });

    await h.search();
    h.holder.settleHeldOffIfDue('2026-09-10T12:00:00Z', NOW);
    await h.search();

    expect(h.holder.pendingHoldOff()).toBe('write');
  });

  it.each([
    ['24 h less 1 ms', '2026-09-21T11:59:59.999Z', false],
    ['24 h', '2026-09-21T12:00:00.000Z', true],
  ])('in one process, the next challenge after %s', (_label, later, isForgiven) => {
    const { holder } = harness({});

    expect(holder.isFirstChallenge(NOW)).toBe(true);
    holder.settle('authenticated');
    holder.settleHeldOffIfDue(challengeRecordOf(NOW), later);

    expect(holder.isFirstChallenge(later)).toBe(isForgiven);
  });

  it('a later forgiven challenge starts its own 24 h', () => {
    const { holder } = harness({});

    expect(holder.isFirstChallenge(NOW)).toBe(true);
    expect(holder.isFirstChallenge('2026-09-21T13:00:00.000Z')).toBe(true);
    expect(holder.isFirstChallenge('2026-09-22T12:00:00.000Z')).toBe(false);
  });

  it('an older record on disk does not replace a challenge that no write took', () => {
    const { holder } = harness({});
    expect(holder.isFirstChallenge(NOW)).toBe(true);

    holder.settleHeldOffIfDue('2026-09-19T13:00:00Z', NOW);

    expect(holder.isFirstChallenge('2026-09-21T11:00:00.000Z')).toBe(false);
  });

  it('a live login 24 h after the challenge removes the record', () => {
    const { holder } = harness({});
    holder.isFirstChallenge(NOW);
    holder.holdOffApplied('mark');

    holder.settleHeldOffIfDue(challengeRecordOf(NOW), '2026-09-21T12:00:00.000Z');
    holder.settle('authenticated');

    expect(holder.pendingHoldOff()).toBe('clear');
  });

  it.each([
    ['a hold-off that ended 1 h ago: a live login removes it', '2026-09-20T11:00:00.000Z', 'clear', true],
    ['a hold-off that ended 23 h ago: the same', '2026-09-19T13:00:00.000Z', 'clear', true],
    ['the record of a challenge 1 h ago: it stays', '2026-09-20T11:00:00Z', undefined, false],
    ['the record of a challenge 23 h ago: it stays', '2026-09-19T13:00:00Z', undefined, false],
    ['the record of a challenge 24 h ago: too old to count', '2026-09-19T12:00:00Z', 'clear', true],
  ])('%s', (_label, holdOffUntil, action, isForgiven) => {
    const { holder } = harness({});
    holder.settleHeldOffIfDue(holdOffUntil, NOW);

    holder.settle('authenticated');

    expect(holder.pendingHoldOff()).toBe(action);
    expect(holder.isFirstChallenge(NOW)).toBe(isForgiven);
  });

  it('a record keeps its second, and a hold-off always has milliseconds', () => {
    expect(challengeRecordOf('2026-09-20T12:00:07.999Z')).toBe('2026-09-20T12:00:07Z');
    expect(isChallengeRecord(challengeRecordOf(NOW))).toBe(true);
    expect(isChallengeRecord(NOW)).toBe(false);
  });

  it('a new process with no record, as after the recovery, forgives its first challenge', () => {
    const { holder } = harness({});
    holder.settleHeldOffIfDue(undefined, NOW);

    expect(holder.isFirstChallenge(NOW)).toBe(true);
  });
});

it('a 2xx that ends the login also ends the count of refusals that named no wait (AD-8)', async () => {
  const REFUSED = response(429, {}, '');
  const answers = [REFUSED, response(200, CLEAR, PLAIN_BODY)];
  const h = harness({ cookieAnswer: () => answers.shift() ?? REFUSED, plain: REFUSED, invalidRequestThreshold: 9 });
  await h.search();

  expect(await h.search()).toMatchObject({ kind: 'yield', retryAfterMs: 3_600_000 });
  expect(await h.search()).toMatchObject({ kind: 'yield', reason: 'session-expired' });
  expect(await h.search()).toMatchObject({ kind: 'yield', retryAfterMs: 3_600_000 });
  expect(h.sent.at(-1)?.cookie).toBeUndefined();
});
