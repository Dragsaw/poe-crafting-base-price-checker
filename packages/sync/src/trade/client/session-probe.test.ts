import { createFakeClockPort, createFakeHttpPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { withEvidence } from '../../test-support/outcome-line.ts';

import { createSessionAuth, SESSION_COOKIE_ENV_VAR } from '../session-auth.ts';
import { STALE_LOCK_AFTER_MS } from '../../chunk/lock.ts';
import { LOST_LOGIN_PAUSE_MS } from '../auth-settle.ts';
import { createTradeGovernor } from '../client.ts';
import { SEARCH_LANE } from '../endpoints.ts';
import {
  BODY,
  CONTACT,
  createProbeHarness,
  DATA_URL,
  FETCH_URL,
  httpOf,
  NOW,
  PROBE_BODY,
  probesOf,
  recordingWait,
  response,
  SEARCH_URL,
} from './test-support.ts';
import type { ProbeOptions } from './test-support.ts';

const SEARCH_POLICY = 'trade-search-request-limit';

const CLEAR_SEARCH_HEADERS = {
  'x-rate-limit-policy': SEARCH_POLICY,
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '5:10:60',
  'x-rate-limit-ip-state': '1:10:0',
};

describe('the session probe (AD-30)', () => {
  /** One rule more than `CLEAR_SEARCH_HEADERS`, nothing saturated. */
  const LIVE_SEARCH_HEADERS = {
    ...CLEAR_SEARCH_HEADERS,
    'x-rate-limit-rules': 'Ip,Account',
    'x-rate-limit-account': '10:10:60',
    'x-rate-limit-account-state': '1:10:0',
  };

  const COOKIE_VALUE = 'probe-value-Q7vXk2pLm9RtYw4Nz8HbJc3FgD6sAe1U';
  const COOKIE = `POESESSID=${COOKIE_VALUE}`;
  const probeHarness = (options: ProbeOptions = {}) =>
    createProbeHarness(
      {
        clear: CLEAR_SEARCH_HEADERS,
        live: LIVE_SEARCH_HEADERS,
        holderFor: (onSettle, value) =>
          createSessionAuth({ [SESSION_COOKIE_ENV_VAR]: value ?? COOKIE_VALUE }, { onSettle }),
      },
      options,
    );

  it('live: the first search carries the cookie and is the answer, later pricing requests carry it, the league request never does', async () => {
    const h = probeHarness();

    await h.leagues();
    const first = await h.search();
    await h.fetch();
    await h.search();
    await h.leagues();

    expect(h.sent.map(({ port, method, url, cookie }) => ({ port, method, url, cookie }))).toEqual([
      { port: 'http', method: 'GET', url: DATA_URL, cookie: undefined },
      { port: 'probe', method: 'POST', url: SEARCH_URL, cookie: COOKIE },
      { port: 'http', method: 'GET', url: FETCH_URL, cookie: COOKIE },
      { port: 'http', method: 'POST', url: SEARCH_URL, cookie: COOKIE },
      { port: 'http', method: 'GET', url: DATA_URL, cookie: undefined },
    ]);
    expect(probesOf(h.sent)[0]?.body).toBe(BODY);
    expect(h.lines).toEqual([withEvidence('authenticated')]);
    expect(h.holder.state).toEqual({ kind: 'authenticated' });
    expect(first.kind === 'response' && first.response.body).toBe(PROBE_BODY);
  });

  it('the settling search folds its State reading into the ledger', async () => {
    const h = probeHarness({
      probe: response(200, { ...CLEAR_SEARCH_HEADERS, 'x-rate-limit-ip-state': '2:10:0' }, PROBE_BODY),
    });

    await h.search();

    const ip = h.governor.pacing.ledger[SEARCH_POLICY]?.rules.find((rule) => rule.name === 'Ip');
    expect(ip?.state[0]?.hits).toBe(2);
    expect(h.lines).toEqual([withEvidence('unauthenticated (not-elevated)')]);
  });

  it('not elevated: one line, the answer is used, and no later request carries the cookie', async () => {
    const h = probeHarness({ probe: response(200, CLEAR_SEARCH_HEADERS, PROBE_BODY) });

    const first = await h.search();
    await h.fetch();
    await h.search();

    expect(first.kind === 'response' && first.response.body).toBe(PROBE_BODY);
    expect(h.lines).toEqual([withEvidence('unauthenticated (not-elevated)')]);
    expect(probesOf(h.sent)).toHaveLength(1);
    expect(httpOf(h.sent).map((entry) => entry.cookie)).toEqual([undefined, undefined]);
  });

  it('a 2xx that names no rule settles nothing: it is used, the fetch goes without the cookie, and the next search settles', async () => {
    let searches = 0;
    const h = probeHarness({
      probe: () => {
        searches += 1;
        return Promise.resolve(response(200, searches === 1 ? {} : LIVE_SEARCH_HEADERS, PROBE_BODY));
      },
    });

    const first = await h.search();
    await h.fetch();
    expect(first.kind === 'response' && first.response.body).toBe(PROBE_BODY);
    expect(h.holder.state).toEqual({ kind: 'unsettled' });
    expect(h.holder.pendingHoldOff()).toBeUndefined();
    await h.search();

    expect(h.sent.map(({ port, cookie }) => ({ port, cookie }))).toEqual([
      { port: 'probe', cookie: COOKIE },
      { port: 'http', cookie: undefined },
      { port: 'probe', cookie: COOKIE },
    ]);
    expect(h.lines).toEqual([withEvidence('authenticated')]);
  });

  it.each([401, 403])(
    'rejected (%i): probe-rejected, a session-expired yield, no invalid-request count, and pricing continues without the cookie',
    async (status) => {
      const h = probeHarness({ probe: response(status, CLEAR_SEARCH_HEADERS, 'nope') });

      const first = await h.search();
      const again = await h.search();

      expect(first).toMatchObject({ kind: 'yield', reason: 'session-expired', invalidRequests: 0 });
      expect(h.lines).toEqual([withEvidence('unauthenticated (probe-rejected)')]);
      expect(h.holder.pendingHoldOff()).toBe('write');
      // Its reading stays, so the next search is paced on the count it named.
      expect(Object.keys(h.governor.pacing.ledger)).toEqual([SEARCH_POLICY]);
      // Threshold 1 is not reached: the request after it still goes out.
      expect(again.kind).toBe('response');
      expect(again.invalidRequests).toBe(0);
      expect(httpOf(h.sent).every((entry) => entry.cookie === undefined)).toBe(true);
    },
  );

  it.each([
    ['a 429', response(429, { 'retry-after': '60' }), 'yield'],
    ['a 503', response(503, {}), 'response'],
    ['a 400', response(400, {}, 'bad'), 'response'],
  ])('%s settles nothing, and a new governor over the same holder sends the cookie again', async (_label, answer, kind) => {
    const h = probeHarness({ probe: answer });

    const first = await h.search();

    expect(first.kind).toBe(kind);
    expect(first.kind === 'response' && first.response.status).toBe(kind === 'response' && answer.status);
    expect(h.holder.state).toEqual({ kind: 'unsettled' });
    expect(h.lines).toEqual([]);
    expect(h.sent.map(({ port }) => port)).toEqual(['probe']);

    const probe = createFakeHttpPort({ [`POST ${SEARCH_URL}`]: response(200, LIVE_SEARCH_HEADERS, PROBE_BODY) });
    const next = createTradeGovernor({
      http: { pricing: createFakeHttpPort({}) },
      clock: createFakeClockPort(NOW),
      wait: recordingWait().wait,
      userAgent: CONTACT,
      auth: { holder: h.holder, probe },
    });
    await next.clients.pricing.send({ method: 'POST', url: SEARCH_URL, body: BODY, lane: SEARCH_LANE, cookieEligible: true });

    expect(probe.requests).toHaveLength(1);
    expect(h.lines).toEqual([withEvidence('authenticated')]);
  });

  it('a refusal without limits after a logged-in 503 leaves no logged-in reading, and pauses 6 h', async () => {
    let searches = 0;
    const h = probeHarness({
      probe: () => {
        searches += 1;
        return Promise.resolve(searches === 1 ? response(503, LIVE_SEARCH_HEADERS) : response(403, {}));
      },
    });

    await h.search();
    const refused = await h.search();

    expect(refused).toMatchObject({ kind: 'yield', reason: 'session-expired', retryAfterMs: LOST_LOGIN_PAUSE_MS });
    expect(h.governor.pacing.ledger).toEqual({});
  });

  it('the pause is not above the cap of notBefore (AD-7), which would cut it unseen', () => {
    expect(LOST_LOGIN_PAUSE_MS).toBe(STALE_LOCK_AFTER_MS);
  });

  describe('a Cloudflare challenge on the first search', () => {
    const CHALLENGE = response(403, { 'CF-Mitigated': 'challenge' }, 'wait');

    it('the first one settles nothing and pauses 6 h; the second in a row is a refusal', async () => {
      const h = probeHarness({ probe: CHALLENGE });

      const first = await h.search();
      expect(first).toMatchObject({ reason: 'session-expired', retryAfterMs: LOST_LOGIN_PAUSE_MS, invalidRequests: 0 });
      expect(h.holder.state).toEqual({ kind: 'unsettled' });
      expect(h.holder.pendingHoldOff()).toBe('mark');
      await h.search();

      expect(h.sent.map(({ cookie }) => cookie)).toEqual([COOKIE, COOKIE]);
      expect(h.lines).toEqual([withEvidence('unauthenticated (probe-rejected)')]);
      expect(h.holder.pendingHoldOff()).toBe('write');
    });

    it.each([
      ['6 h old, from an earlier process', '2026-09-20T06:00:00Z', 'write'],
      ['24 h old: too old to count', '2026-09-19T12:00:00Z', 'mark'],
    ])('after the record of a challenge that is %s', async (_label, holdOffUntil, action) => {
      const h = probeHarness({ probe: CHALLENGE });
      h.holder.settleHeldOffIfDue(holdOffUntil, NOW);

      await h.search();

      expect(h.holder.pendingHoldOff()).toBe(action);
    });
  });

  it('a throw settles nothing, and reaches the caller without the cookie', async () => {
    const h = probeHarness({ probe: () => Promise.reject(new TypeError(`fetch failed (${COOKIE})`)) });

    await expect(h.search()).rejects.toThrow('fetch failed (POESESSID=[redacted])');

    expect(h.holder.state).toEqual({ kind: 'unsettled' });
    expect(h.lines).toEqual([]);
  });

  it('a 4xx other than 401, 403 and 429 counts as an invalid request, for the caller to abort on', async () => {
    const h = probeHarness({ probe: response(400, CLEAR_SEARCH_HEADERS, 'bad') });

    const first = await h.search();

    expect(first.invalidRequests).toBe(1);
  });

  it('a wait above two minutes prints its cause and bucket before it starts', async () => {
    const full = { ...CLEAR_SEARCH_HEADERS, 'x-rate-limit-ip': '300:21600:3600', 'x-rate-limit-ip-state': '300:21600:0' };
    const h = probeHarness({ probe: response(200, full, PROBE_BODY) });

    await h.search();
    expect(h.logs).toEqual([]);
    await h.search();

    expect(h.waits).toEqual([21_600_000]);
    expect(h.logs).toEqual([
      `sync: waiting until 2026-09-20T18:00:00.000Z on lane ${SEARCH_LANE} (window: Ip 300 per 21600 s, policy ${SEARCH_POLICY})`,
    ]);
  });

  it('an unmarked request never carries the cookie and settles nothing', async () => {
    const h = probeHarness();

    await h.leagues();
    await h.governor.clients.pricing.send({ method: 'POST', url: SEARCH_URL, body: BODY });

    expect(probesOf(h.sent)).toEqual([]);
    expect(h.holder.state).toEqual({ kind: 'unsettled' });
  });

  it.each([
    [120, 0],
    [121, 1],
  ])('a wait of %i s prints %i lines: the limit is two minutes', async (seconds, printed) => {
    const full = { ...CLEAR_SEARCH_HEADERS, 'x-rate-limit-ip': `1:${String(seconds)}:60`, 'x-rate-limit-ip-state': `1:${String(seconds)}:0` };
    const h = probeHarness({ probe: response(200, full, PROBE_BODY) });

    await h.search();
    await h.search();

    expect(h.waits).toEqual([seconds * 1000]);
    expect(h.logs).toHaveLength(printed);
  });

  it('prints a long wait before it starts', async () => {
    const events: string[] = [];
    const full = { ...CLEAR_SEARCH_HEADERS, 'x-rate-limit-ip': '1:600:60', 'x-rate-limit-ip-state': '1:600:0' };
    const { clients } = createTradeGovernor({
      http: { pricing: createFakeHttpPort({ [`POST ${SEARCH_URL}`]: response(200, full, PROBE_BODY) }) },
      clock: createFakeClockPort(NOW),
      wait: () => {
        events.push('wait');
        return Promise.resolve();
      },
      userAgent: CONTACT,
      log: () => {
        events.push('log');
      },
    });
    const search = { method: 'POST', url: SEARCH_URL, body: BODY, lane: SEARCH_LANE } as const;

    await clients.pricing.send(search);
    await clients.pricing.send(search);

    expect(events).toEqual(['log', 'wait']);
  });

  it('a 429 whose rate-limit headers echo the cookie is scrubbed from its line', async () => {
    const h = probeHarness({
      probe: response(429, { ...CLEAR_SEARCH_HEADERS, 'retry-after': '60', 'x-rate-limit-note': COOKIE }),
    });

    await h.search();

    expect(h.logs).toHaveLength(1);
    expect(h.logs[0]).toContain('"x-rate-limit-note":"POESESSID=[redacted]"');
    expect(h.logs[0]).not.toContain(COOKIE_VALUE);
  });

  it('a rule name that echoes the cookie is scrubbed from the wait line', async () => {
    const echo = COOKIE_VALUE.toLowerCase();
    const h = probeHarness({
      value: echo,
      probe: response(200, {
        'x-rate-limit-policy': SEARCH_POLICY,
        'x-rate-limit-rules': echo,
        [`x-rate-limit-${echo}`]: '300:21600:3600',
        [`x-rate-limit-${echo}-state`]: '300:21600:0',
      }),
    });

    await h.search();
    await h.search();

    expect(h.logs).toHaveLength(1);
    expect(h.logs[0]).toContain('window: [redacted] 300 per 21600 s');
  });

  it('a settled holder never probes again', async () => {
    const h = probeHarness();

    await h.search();
    await h.search();
    await h.search();

    expect(probesOf(h.sent)).toHaveLength(1);
    expect(h.lines).toEqual([withEvidence('authenticated')]);
  });

  it.each([
    ['absent', ''],
    ['malformed', 'a b'],
  ])('an %s holder never probes and never attaches', async (_label, value) => {
    const h = probeHarness({ value });

    await h.search();
    await h.fetch();

    expect(probesOf(h.sent)).toEqual([]);
    expect(h.sent.every((entry) => entry.cookie === undefined)).toBe(true);
  });

  it('a live probe records the clear action and keeps its policy', async () => {
    const h = probeHarness();

    await h.search();

    expect(h.holder.livePolicy).toBe(SEARCH_POLICY);
    expect(h.holder.pendingHoldOff()).toBe('clear');
  });
});
