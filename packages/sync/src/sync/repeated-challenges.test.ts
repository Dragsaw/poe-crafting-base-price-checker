import { createFakeClockPort } from '@poe/contracts';
import type { FakeFiles, HttpPort, HttpRequest, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LOCK_PATH } from '../chunk/lock.ts';
import type { SyncProfileName } from '../rare-jewels/profile-selection.ts';
import { DIRECTIONS, environmentFor } from '../rare-jewels/test-support.ts';
import { RARE_SEEDS } from '../rare-jewels/triples.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor } from '../sync-batch/test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { filesOf } from '../test-support/faulty-disk.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { ENTRY, LEAGUE, lines, NOW, SECOND, sessionFor } from './test-support.ts';

const HOUR_MS = 3_600_000;
const START_MS = Date.parse(NOW);
const WINDOW_MS = 6 * HOUR_MS;
const RESTARTS = [
  ['a restart each 4 h', 4],
  ['no restart', 1000],
] as const;

interface Sent {
  readonly hour: number;
  readonly hasCookie: boolean;
  readonly isSearch: boolean;
  readonly isChallenged: boolean;
}

/** `hour` counts from the start, `nth` counts the cookie requests from 1. */
type IsChallenged = (request: { readonly isSearch: boolean; readonly hour: number; readonly nth: number }) => boolean;

/** A tenth of the real limits (GM-71), so that four days stay quick: 60 searches in 6 h with a login, 30 without. */
function server(nowMs: () => number, isChallenged: IsChallenged) {
  const sent: Sent[] = [];
  const countedAt: number[] = [];
  let cookieRequests = 0;
  const answer = (request: HttpRequest): HttpResponse => {
    const hasCookie = request.headers['cookie'] !== undefined;
    const isSearch = request.method === 'POST';
    const hour = (nowMs() - START_MS) / HOUR_MS;
    cookieRequests += hasCookie ? 1 : 0;
    const isStopped = hasCookie && isChallenged({ isSearch, hour, nth: cookieRequests });
    sent.push({ hour, hasCookie, isSearch, isChallenged: isStopped });
    if (isStopped) {
      return { status: 403, headers: { 'cf-mitigated': 'challenge' }, body: '' };
    }
    if (!isSearch) {
      return { status: 200, headers: {}, body: '{"result":[]}' };
    }
    countedAt.push(nowMs());
    const hits = countedAt.filter((at) => at > nowMs() - WINDOW_MS).length;
    const limit = hasCookie ? 60 : 30;
    return {
      status: hits > limit ? 429 : 200,
      headers: {
        'x-rate-limit-policy': 'search-policy',
        'x-rate-limit-rules': hasCookie ? 'Account,Ip' : 'Ip',
        'x-rate-limit-ip': `${String(limit)}:21600:3600`,
        'x-rate-limit-ip-state': `${String(hits)}:21600:0`,
        ...(hasCookie && { 'x-rate-limit-account': '3:5:60', 'x-rate-limit-account-state': '1:5:0' }),
      },
      body: JSON.stringify({ id: 'S1', complexity: 1, result: ['r1'], total: 1 }),
    };
  };
  return { sent, answer };
}

/** Sync from hour 0 to `hours`, as one process after another on the same files. */
async function simulate(name: SyncProfileName, hours: number, restartHours: number, isChallenged: IsChallenged) {
  let nowMs = START_MS;
  const endMs = START_MS + hours * HOUR_MS;
  const { sent, answer } = server(() => nowMs, isChallenged);
  const auth: string[] = [];
  let files: FakeFiles = RARE_SEEDS;
  while (nowMs < endMs) {
    const stopMs = Math.min(endMs, nowMs + restartHours * HOUR_MS);
    const built = sessionFor({
      env: { ...environmentFor(name), [SESSION_COOKIE_ENV_VAR]: 'c'.repeat(32) },
      tracked: [ENTRY, SECOND],
      seeded: files,
      stopAfter: 1_000_000,
    });
    built.clock.set(new Date(nowMs).toISOString());
    const pass = (ms: number): Promise<void> => {
      nowMs = Math.min(stopMs, nowMs + Math.max(ms, 1));
      built.clock.set(new Date(nowMs).toISOString());
      if (nowMs >= stopMs) {
        built.controller.abort();
      }
      return Promise.resolve();
    };
    const http: HttpPort = {
      send: (request) =>
        request.method === 'GET' && request.url.includes('/data/') ? built.http.send(request) : Promise.resolve(answer(request)),
    };
    // eslint-disable-next-line no-await-in-loop -- one process after another
    expect(await syncSessionCommand({ ...built.deps, http, wait: pass, sleep: pass })).toBe(0);
    auth.push(...lines(built.auth));
    // eslint-disable-next-line no-await-in-loop -- the next process starts from these files
    files = Object.fromEntries(Object.entries(await filesOf(built.fs)).filter(([path]) => path !== LOCK_PATH));
  }
  return { sent, auth };
}

/** Answered searches in each 6 h of four days. */
function answeredPer6h(sent: readonly Sent[]): number[] {
  return Array.from({ length: 16 }, (_, index) =>
    sent.filter(({ hour, isSearch, isChallenged }) => isSearch && !isChallenged && Math.floor(hour / 6) === index).length,
  );
}

/** One challenge at the first cookie request at or after each of `hours`. */
function challengedAt(...hours: readonly number[]): IsChallenged {
  const due = [...hours];
  return ({ hour }) => {
    if (due.length === 0 || hour < (due[0] ?? 0)) {
      return false;
    }
    due.shift();
    return true;
  };
}

const challengeHours = (sent: readonly Sent[]): number[] => sent.filter(({ isChallenged }) => isChallenged).map(({ hour }) => hour);

const LOOPS: readonly (readonly [string, IsChallenged])[] = [
  ['each cookie fetch', ({ isSearch }) => !isSearch],
  // At a tenth of the real limits, each 10th here is each 100th on the real site.
  ['each 10th cookie request', ({ nth }) => nth % 10 === 0],
  ['each 100th cookie request', ({ nth }) => nth % 100 === 0],
  ['each cookie request', () => true],
];

describe.each(DIRECTIONS)('%s: Cloudflare challenges over four days (AD-30)', (name) => {
  describe.each(RESTARTS)('%s', (_label, restartHours) => {
    it.each(LOOPS)('%s is challenged: at most two challenges in 24 h, and pricing goes on', async (_what, isChallenged) => {
      const { sent } = await simulate(name, 96, restartHours, isChallenged);

      const at = challengeHours(sent);
      expect(at.length).toBeGreaterThanOrEqual(2);
      expect(at.slice(2).every((hour, index) => hour - (at[index] ?? 0) >= 24)).toBe(true);
      const answered = answeredPer6h(sent);
      // Two pauses of 6 h leave half of each day, at the logged-out rate of 18 or more in 6 h (AD-45).
      const perDay = [0, 4, 8, 12].map((from) => answered.slice(from, from + 4).reduce((sum, count) => sum + count, 0));
      expect(perDay.every((count) => count >= 36)).toBe(true);
    });

    it('one challenge each 30 h costs one pause each, and the login survives', async () => {
      const { sent, auth } = await simulate(name, 96, restartHours, challengedAt(10, 40, 70));

      expect(challengeHours(sent)).toHaveLength(3);
      expect(sent.every(({ hasCookie }) => hasCookie)).toBe(true);
      expect(auth.filter((line) => line.includes('unauthenticated (')).every((line) => line.includes('not-probed'))).toBe(true);
      expect(answeredPer6h(sent).filter((count) => count >= 36).length).toBeGreaterThanOrEqual(9);
    });
  });

  it('one challenge after a real hold-off and a live login is forgiven', async () => {
    const { sent, auth } = await simulate(name, 72, 4, challengedAt(5, 7, 45));

    expect(challengeHours(sent)).toHaveLength(3);
    expect(auth.filter((line) => line.includes('probe-rejected'))).toHaveLength(1);
    expect(sent.filter(({ hour }) => hour > 45).every(({ hasCookie }) => hasCookie)).toBe(true);
  });

  it('sync:batch: the second challenged run is a refusal, and the third prices without the cookie', async () => {
    let nowMs = START_MS;
    const { sent, answer } = server(() => nowMs, ({ isSearch }) => !isSearch);
    let files: FakeFiles = RARE_SEEDS;
    for (const hour of [0, 6.1, 12.2]) {
      nowMs = START_MS + hour * HOUR_MS;
      const built = dependenciesFor(LEAGUE, {
        env: { ...environmentFor(name), [SESSION_COOKIE_ENV_VAR]: 'c'.repeat(32) },
        tracked: [ENTRY],
        seeded: files,
      });
      const http: HttpPort = {
        send: (request) => (request.url.includes('/data/') ? built.http.send(request) : Promise.resolve(answer(request))),
      };
      const clock = createFakeClockPort(new Date(nowMs).toISOString());
      // eslint-disable-next-line no-await-in-loop -- one process after another
      expect(await syncCommand({ ...built.deps, http, clock })).toBe(0);
      // eslint-disable-next-line no-await-in-loop -- the next process starts from these files
      files = Object.fromEntries(Object.entries(await filesOf(built.fs)).filter(([path]) => path !== LOCK_PATH));
    }

    expect(challengeHours(sent)).toEqual([0, 6.1]);
    const last = sent.filter(({ hour }) => hour > 12);
    expect(last.some(({ isSearch }) => !isSearch)).toBe(true);
    expect(last.every(({ hasCookie }) => !hasCookie)).toBe(true);
  });
});
