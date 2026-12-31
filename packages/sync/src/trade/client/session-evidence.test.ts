import { describe, expect, it } from 'vitest';

import { createSessionAuth, SESSION_COOKIE_ENV_VAR } from '../session-auth.ts';
import { createProbeHarness, response } from './test-support.ts';
import type { ProbeOptions } from './test-support.ts';

const SEARCH_POLICY = 'trade-search-request-limit';
const CLEAR_HEADERS = {
  'x-rate-limit-policy': SEARCH_POLICY,
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '5:10:60',
  'x-rate-limit-ip-state': '1:10:0',
};
/** A second rule: a live cookie; names illustrative. */
const LIVE_HEADERS = {
  ...CLEAR_HEADERS,
  'x-rate-limit-rules': 'Ip,Account',
  'x-rate-limit-account': '10:10:60',
  'x-rate-limit-account-state': '1:10:0',
};
const EDGE_HEADERS = {
  server: 'cloudflare',
  'cf-ray': '8f1e2d3c4b5a6978-FRA',
  'content-type': 'text/html',
};
const CLOUDFLARE_HEADERS = { ...EDGE_HEADERS, 'cf-mitigated': 'challenge' };
const COOKIE_VALUE = 'evidence-value-Z4pQ9mWx2LkT7vRb3NcJ8hYd5GfS1aE6';
const NO_HINTS = 'cf-ray=- server=- cf-mitigated=- content-type=-';

const probeHarness = (options: ProbeOptions = {}) =>
  createProbeHarness(
    {
      clear: CLEAR_HEADERS,
      live: LIVE_HEADERS,
      holderFor: (onSettle, value) => createSessionAuth({ [SESSION_COOKIE_ENV_VAR]: value ?? COOKIE_VALUE }, { onSettle }),
    },
    options,
  );

describe('session-auth evidence on each outcome line', () => {
  it('E3, live: the probe leg and its rule names', async () => {
    const h = probeHarness();

    await h.search();

    expect(h.lines).toEqual([
      `authenticated: leg=probe status=200 policy=${SEARCH_POLICY} rules=Ip,Account ${NO_HINTS}`,
    ]);
  });

  it('E3, not elevated: the probe answered with one rule name', async () => {
    const h = probeHarness({ probe: response(200, CLEAR_HEADERS, '{}') });

    await h.search();

    expect(h.lines).toEqual([
      `unauthenticated (not-elevated): leg=probe status=200 policy=${SEARCH_POLICY} rules=Ip ${NO_HINTS}`,
    ]);
  });

  it.each([
    ['a 503', response(503, {}, 'upstream down'), `status=503 policy=- rules=- ${NO_HINTS} body="upstream down"`],
    ['a 400', response(400, {}, ''), `status=400 policy=- rules=- ${NO_HINTS}`],
    ['a 2xx that names no rule', response(200, {}, '{}'), `status=200 policy=- rules=- ${NO_HINTS}`],
  ])('%s on the first search: one evidence line in the log, and no change of state', async (_label, answer, evidence) => {
    const h = probeHarness({ probe: answer });

    await h.search();

    expect(h.logs).toEqual([`sync: the login check is still open: leg=probe ${evidence}`]);
    expect(h.lines).toEqual([]);
    expect(h.holder.state).toEqual({ kind: 'unsettled' });
  });

  it('a throw on the first search: the error class only, never its message', async () => {
    const h = probeHarness({ probe: () => Promise.reject(new TypeError(`fetch failed (${COOKIE_VALUE})`)) });

    await expect(h.search()).rejects.toThrow('fetch failed');

    expect(h.logs).toEqual(['sync: the login check is still open: leg=probe error=TypeError']);
  });

  it('E3, rejected by Cloudflare the second time in a row: the hints and the body snippet', async () => {
    const h = probeHarness({ probe: response(403, CLOUDFLARE_HEADERS, '<!DOCTYPE html><title>Just a moment</title>') });

    await h.search();
    expect(h.lines).toEqual([]);
    await h.search();

    expect(h.lines).toEqual([
      'unauthenticated (probe-rejected): leg=probe status=403 policy=- rules=- ' +
        'cf-ray=8f1e2d3c4b5a6978-FRA server=cloudflare cf-mitigated=challenge content-type=text/html ' +
        'body="<!DOCTYPE html><title>Just a moment</title>"',
    ]);
  });

  it('E1, E5: a 403 on the cookie fetch; a cookie the body echoes across the cut is redacted first', async () => {
    const body = `${'x'.repeat(150)}${COOKIE_VALUE} <html>`;
    const h = probeHarness({
      cookieAnswer: (request) =>
        request.method === 'GET'
          ? response(403, { ...EDGE_HEADERS, 'set-cookie': `POESESSID=${COOKIE_VALUE}` }, body)
          : response(200, LIVE_HEADERS, '{}'),
    });

    await h.search();
    await h.fetch();

    expect(h.lines).toHaveLength(2);
    expect(h.lines[1]).toBe(
      'unauthenticated (expired): leg=fetch status=403 policy=- rules=- ' +
        'cf-ray=8f1e2d3c4b5a6978-FRA server=cloudflare cf-mitigated=- content-type=text/html ' +
        `body="${'x'.repeat(150)}[redacted]"`,
    );
    expect(h.lines.join('\n')).not.toContain(COOKIE_VALUE.slice(10, 18));
  });

  it('E2: a 2xx search under the live policy with one rule name expires the cookie', async () => {
    const h = probeHarness({
      cookieAnswer: (request) =>
        request.method === 'POST' && request.headers['cookie'] !== undefined
          ? response(200, { ...CLEAR_HEADERS, 'content-type': 'application/json' }, '{"id":"S2"}')
          : response(200, LIVE_HEADERS, '{}'),
    });

    await h.search();
    await h.search();

    expect(h.lines[1]).toBe(
      `unauthenticated (expired): leg=search status=200 policy=${SEARCH_POLICY} rules=Ip ` +
        'cf-ray=- server=- cf-mitigated=- content-type=application/json',
    );
  });
});
