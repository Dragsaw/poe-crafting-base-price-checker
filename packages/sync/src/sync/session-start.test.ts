import type { HttpPort, HttpRequest, HttpResponse, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { syncSessionCommand } from '../sync.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { USER_AGENT_ENV_VAR } from '../trade/user-agent.ts';
import { CONTACT, ENTRY, NO_RESULTS, NOW, SECOND, sessionFor } from './test-support.ts';

const PERIOD_MS = 21_600_000;
const COOKIE_ENV = { [USER_AGENT_ENV_VAR]: CONTACT, [SESSION_COOKIE_ENV_VAR]: 'c'.repeat(32) };
const TRACKED: readonly TrackedEntry[] = [ENTRY, SECOND, { ...ENTRY, itemLevelMin: 84 }];

/** How the server treats the cookie; `dead` answers it as a logged-out request. */
type Cookie = 'live' | 'dead' | 'refused' | 'refused-without-limits';

interface Seen {
  readonly atMs: number;
  readonly hasCookie: boolean;
  readonly status: number;
}

/** One address count over a sliding window: 300 without a live cookie, 600 and a second rule with it. */
function addressServer(used: number, cookie: Cookie, nowMs: () => number) {
  const startMs = Date.parse(NOW);
  const counted = Array.from({ length: used }, (_, index) => startMs - (index * PERIOD_MS) / used);
  const seen: Seen[] = [];
  const statusOf = (hasCookie: boolean, isFull: boolean): number => {
    if (hasCookie && cookie.startsWith('refused')) {
      return 401;
    }
    return isFull ? 429 : 200;
  };
  const answer = (request: HttpRequest): HttpResponse => {
    const hasCookie = request.headers['cookie'] !== undefined;
    const isLive = hasCookie && cookie === 'live';
    const limit = isLive ? 600 : 300;
    counted.push(nowMs());
    const hits = counted.filter((at) => at > nowMs() - PERIOD_MS).length;
    const status = statusOf(hasCookie, hits > limit);
    seen.push({ atMs: nowMs() - startMs, hasCookie, status });
    if (status === 401 && cookie === 'refused-without-limits') {
      return { status, headers: {}, body: '' };
    }
    return {
      status,
      headers: {
        'x-rate-limit-policy': 'search-policy',
        'x-rate-limit-rules': isLive ? 'Account,Ip' : 'Ip',
        'x-rate-limit-ip': `${String(limit)}:21600:3600`,
        'x-rate-limit-ip-state': `${String(hits)}:21600:${status === 429 ? '3600' : '0'}`,
        ...(isLive && { 'x-rate-limit-account': '3:5:60', 'x-rate-limit-account-state': '1:5:0' }),
        ...(status === 429 && { 'retry-after': '3600' }),
      },
      body: status === 200 ? NO_RESULTS : '',
    };
  };
  return { seen, answer };
}

async function start(used: number, cookie: Cookie) {
  const clock = { nowMs: () => Date.parse(NOW) };
  const server = addressServer(used, cookie, () => clock.nowMs());
  const session = sessionFor({
    env: COOKIE_ENV,
    tracked: TRACKED,
    stopAfter: 3,
    http: (fake): HttpPort => ({
      send: (request) =>
        request.method === 'POST' ? Promise.resolve(server.answer(request)) : fake.send(request),
    }),
  });
  clock.nowMs = () => Date.parse(session.clock.now());
  expect(await syncSessionCommand(session.deps)).toBe(0);
  return { ...session, seen: server.seen };
}

function statuses(seen: readonly Seen[]): string[] {
  return seen.map(({ hasCookie, status }) => `${hasCookie ? 'cookie' : 'plain'} ${String(status)}`);
}

function gapsS(seen: readonly Seen[]): number[] {
  return seen.slice(1).map(({ atMs }, index) => Math.round((atMs - (seen[index]?.atMs ?? 0)) / 1000));
}

describe('a session start with a live cookie (AD-30)', () => {
  it.each([
    [200, 55],
    [290, 55],
    [299, 55],
    [300, 55],
    [313, 55],
    [388, 55],
    // From 65% of 600 up, the free slots set the gap (AD-45).
    [390, 103],
  ])('%i used: the first search logs in, and the next one follows after %i s', async (used, gapS) => {
    const { seen, waits, auth } = await start(used, 'live');

    expect(statuses(seen)).toEqual(['cookie 200', 'cookie 200', 'cookie 200']);
    expect(gapsS(seen)[0]).toBe(gapS);
    expect(waits).toEqual([]);
    expect(auth.map(({ line }) => line)).toEqual([
      expect.stringContaining('pnpm sync: authenticated: leg=probe status=200 policy=search-policy rules=Account,Ip'),
    ]);
  });
});

describe('a session start with a dead cookie (AD-30)', () => {
  it.each([
    [200, 218],
    [290, 2400],
    [299, 21_600],
  ])('%i used, answered as logged out: not-elevated, and the pace is the logged-out one (%i s)', async (used, gapS) => {
    const { seen, auth } = await start(used, 'dead');

    expect(statuses(seen)).toEqual(['cookie 200', 'plain 200', 'plain 200']);
    expect(gapsS(seen)[0]).toBe(gapS);
    expect(auth[0]?.line).toContain('unauthenticated (not-elevated): leg=probe status=200');
  });

  it.each([300, 313, 390])('%i used, the logged-out limit is full: one 429, then a full window', async (used) => {
    const { seen, auth } = await start(used, 'dead');

    expect(statuses(seen)).toEqual(['cookie 429', 'cookie 200', 'plain 200']);
    expect(gapsS(seen)[0]).toBe(21_600);
    expect(auth[0]?.line).toContain('unauthenticated (not-elevated)');
  });

  it.each([
    [200, 218],
    [290, 2400],
    [299, 21_600],
    [300, 21_600],
    [313, 21_600],
    [390, 21_600],
  ])('%i used, refused with its limits: no logged-out search before %i s', async (used, gapS) => {
    const { seen, auth } = await start(used, 'refused');

    expect(statuses(seen)).toEqual(['cookie 401', 'plain 200', 'plain 200']);
    expect(gapsS(seen)[0]).toBe(gapS);
    expect(auth[0]?.line).toContain('unauthenticated (probe-rejected): leg=probe status=401');
  });
});

describe('a refusal without rate-limit headers (AD-30, not covered)', () => {
  it.each([
    [290, 'plain 200'],
    [299, 'plain 429'],
    [390, 'plain 429'],
  ])('%i used: the next search does not know the count, and gets %s', async (used, answer) => {
    const { seen } = await start(used, 'refused-without-limits');

    expect(statuses(seen).slice(0, 2)).toEqual(['cookie 401', answer]);
    // The cold backoff, not a gap from the count.
    expect(gapsS(seen)[0]).toBe(36);
  });
});

describe('the wait lines', () => {
  it('a wait above two minutes names its cause and bucket', async () => {
    const { out } = await start(290, 'dead');

    expect(out.map(({ line }) => line)).toContain(
      'pnpm sync: waiting until 2026-09-26T12:40:00.000Z (spreading requests over the rate-limit buckets; ' +
        'spread: Ip 300 per 21600 s, policy search-policy)',
    );
  });

  it('a normal gap stays short', async () => {
    const { out } = await start(290, 'live');

    expect(out.map(({ line }) => line)).toContain(
      'pnpm sync: waiting until 2026-09-26T12:00:55.385Z (spreading requests over the rate-limit buckets)',
    );
  });
});
