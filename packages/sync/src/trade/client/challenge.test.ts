import { describe, expect, it } from 'vitest';

import { withEvidence } from '../../test-support/outcome-line.ts';
import { LOST_LOGIN_PAUSE_MS } from '../auth-settle.ts';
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
    expect(h.holder.pendingHoldOff()).toBe('clear');
  });

  it('the next one in a row is the refusal', async () => {
    const h = harness({ probe: probing(LIVE_ANSWER, CHALLENGE), cookieAnswer: () => CHALLENGE });

    await h.search();
    await h.fetch();
    expect(await h.search()).toMatchObject(PAUSE);

    expect(h.lines).toEqual([withEvidence('authenticated'), withEvidence('unauthenticated (probe-rejected)')]);
    expect(h.holder.pendingHoldOff()).toBe('write');
  });

  it('a live login between two challenges makes the second one a first one', async () => {
    const h = harness({ probe: probing(CHALLENGE, LIVE_ANSWER), cookieAnswer: () => CHALLENGE });

    await h.search();
    await h.search();
    expect(await h.fetch()).toMatchObject(PAUSE);

    expect(h.lines).toEqual([withEvidence('authenticated')]);
    expect(h.holder.state).toEqual({ kind: 'unsettled' });
    expect(h.holder.pendingHoldOff()).toBe('mark');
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

    expect(h.logs).toEqual([]);
  });
});

describe('challenges in a row (AD-30)', () => {
  it.each([
    ['23 h 59 min', '2026-09-19T12:01:00.000Z', 'write'],
    ['24 h', '2026-09-19T12:00:00.000Z', 'mark'],
  ])('a failed login that ended %s ago', async (_label, holdOffUntil, action) => {
    const h = harness({ probe: CHALLENGE });
    h.holder.settleHeldOffIfDue(holdOffUntil, NOW);

    await h.search();

    expect(h.holder.pendingHoldOff()).toBe(action);
  });

  it('an old record on disk does not hide the challenge that this process saw', async () => {
    const h = harness({ probe: CHALLENGE });

    await h.search();
    h.holder.settleHeldOffIfDue('2026-09-10T12:00:00.000Z', NOW);
    await h.search();

    expect(h.holder.pendingHoldOff()).toBe('write');
  });
});
