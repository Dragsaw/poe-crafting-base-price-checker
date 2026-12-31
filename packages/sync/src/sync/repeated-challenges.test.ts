import { createFakeClockPort } from '@poe/contracts';
import type { FakeFiles, HttpPort, HttpRequest, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LOCK_PATH } from '../chunk/lock.ts';
import { SYNC_PROFILE_PATHS } from '../rare-jewels/profile-selection.ts';
import type { SyncProfileName } from '../rare-jewels/profile-selection.ts';
import { DIRECTIONS, environmentFor } from '../rare-jewels/test-support.ts';
import { RARE_SEEDS } from '../rare-jewels/triples.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor } from '../sync-batch/test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { filesOf } from '../test-support/faulty-disk.ts';
import { challengeRecordOf } from '../trade/auth-settle.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { answeredPer6h, answeredPerDay, BOUNDED_LOOP, challengedAt, challengeHours, HOUR_MS, loopOf } from './challenge-loop.test-support.ts';
import type { IsChallenged, Sent } from './challenge-loop.test-support.ts';
import { ENTRY, LEAGUE, lines, NOW, SECOND, sessionFor } from './test-support.ts';

const START_MS = Date.parse(NOW);
const WINDOW_MS = 6 * HOUR_MS;

/** A tenth of the real limits (GM-71), so that four days stay quick: 60 searches in 6 h with a login, 30 without. */
function server(nowMs: () => number, { isChallenged, isRefused = () => false, isCookieDead = false }: Answer) {
  const sent: Sent[] = [];
  const countedAt: number[] = [];
  let cookieRequests = 0;
  const searchAnswer = (hasCookie: boolean): HttpResponse => {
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
  const answer = (request: HttpRequest): HttpResponse => {
    const hasCookie = request.headers['cookie'] !== undefined;
    const isSearch = request.method === 'POST';
    const hour = (nowMs() - START_MS) / HOUR_MS;
    cookieRequests += hasCookie ? 1 : 0;
    const isStopped = hasCookie && !isRefused(hour) && isChallenged({ isSearch, hour, nth: cookieRequests });
    sent.push({ hour, hasCookie, isSearch, isChallenged: isStopped });
    if (isStopped) {
      return { status: 403, headers: { 'cf-mitigated': 'challenge' }, body: '' };
    }
    if (hasCookie && isCookieDead) {
      return { status: 401, headers: {}, body: '' };
    }
    if (!isSearch || isRefused(hour)) {
      return isRefused(hour) ? { status: 429, headers: {}, body: '' } : { status: 200, headers: {}, body: '{"result":[]}' };
    }
    return searchAnswer(hasCookie);
  };
  return { sent, answer };
}

/** A challenge on a cookie request, and hours in which each request gets a `429` without headers. */
interface Answer {
  readonly isChallenged: IsChallenged;
  readonly isRefused?: (hour: number) => boolean;
  /** Each cookie request gets the `401` of a login that ended. */
  readonly isCookieDead?: boolean;
}

interface World {
  /** The profile of the process that starts at `hour`. */
  readonly nameAt: (hour: number) => SyncProfileName;
  readonly hours: number;
  readonly restartHours: number;
  readonly answer: Answer;
  /** Files beside the inputs, e.g. a progress file. */
  readonly seeded?: FakeFiles;
  /** What the clock of the host shows at `hour`, less the true time. */
  readonly clockErrorHours?: (hour: number) => number;
}

/** Sync from hour 0 to `hours`, as one process after another on the same files. */
async function simulateWorld({ nameAt, hours, restartHours, answer: rule, seeded = {}, clockErrorHours = () => 0 }: World) {
  let nowMs = START_MS;
  const endMs = START_MS + hours * HOUR_MS;
  const { sent, answer } = server(() => nowMs, rule);
  const shown = (): string => new Date(nowMs + clockErrorHours((nowMs - START_MS) / HOUR_MS) * HOUR_MS).toISOString();
  const auth: string[] = [];
  let files: FakeFiles = { ...RARE_SEEDS, ...seeded };
  while (nowMs < endMs) {
    const stopMs = Math.min(endMs, nowMs + restartHours * HOUR_MS);
    const built = sessionFor({
      env: { ...environmentFor(nameAt((nowMs - START_MS) / HOUR_MS)), [SESSION_COOKIE_ENV_VAR]: 'c'.repeat(32) },
      tracked: [ENTRY, SECOND],
      seeded: files,
      stopAfter: 1_000_000,
    });
    built.clock.set(shown());
    const pass = (ms: number): Promise<void> => {
      nowMs = Math.min(stopMs, nowMs + Math.max(ms, 1));
      built.clock.set(shown());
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
  return { sent, auth, files };
}

/** `simulateWorld` for one profile. */
function simulate(name: SyncProfileName, hours: number, restartHours: number, isChallenged: IsChallenged) {
  return simulateWorld({ nameAt: () => name, hours, restartHours, answer: { isChallenged } });
}

const RESTARTS = [
  ['a restart each 4 h', 4],
  ['no restart', 1000],
] as const;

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

      expect(loopOf(sent)).toEqual(BOUNDED_LOOP);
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
    const { sent, answer } = server(() => nowMs, { isChallenged: ({ isSearch }) => !isSearch });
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

const otherOf = (name: SyncProfileName): SyncProfileName => (name === 'crafting-bases' ? 'rare-jewels' : 'crafting-bases');
const isoAt = (hour: number): string => new Date(START_MS + hour * HOUR_MS).toISOString();
const progressWith = (name: SyncProfileName, authHoldOffUntil: string): FakeFiles => ({
  [SYNC_PROFILE_PATHS[name].progress]: {
    contents: JSON.stringify({ schemaVersion: '1.2.0', completed: [], authHoldOffUntil }),
  },
});
const heldOffUntil = (name: SyncProfileName, hour: number): FakeFiles => progressWith(name, isoAt(hour));
const refusals = (auth: readonly string[]): string[] => auth.filter((line) => /probe-rejected|expired|held-off/.test(line));

describe.each(DIRECTIONS)('%s: the kind of a saved time (AD-30)', (name) => {
  const other = otherOf(name);
  const world: Omit<World, 'answer'> = { nameAt: () => name, hours: 48, restartHours: 4 };

  it.each([
    ['in the hours after it', 20.5],
    ['on the first search of a process', 16],
  ])('a hold-off that ended in the file of the other profile, and one challenge %s: the login survives', async (_label, hour) => {
    const { sent, auth } = await simulateWorld({
      ...world,
      seeded: heldOffUntil(other, -1),
      answer: { isChallenged: challengedAt(hour) },
    });

    expect(challengeHours(sent)).toHaveLength(1);
    expect(refusals(auth)).toEqual([]);
    expect(sent.every(({ hasCookie }) => hasCookie)).toBe(true);
  });

  it('a hold-off that ended in the file of the other profile, and each cookie request is challenged: pricing goes on', async () => {
    const { sent } = await simulateWorld({
      ...world,
      hours: 96,
      seeded: heldOffUntil(other, -1),
      answer: { isChallenged: () => true },
    });

    expect(loopOf(sent)).toEqual(BOUNDED_LOOP);
  });

  it('a dead cookie, and a record in the other file that is 40 h later than the clock: one try in 24 h, and pricing goes on', async () => {
    const { sent } = await simulateWorld({
      ...world,
      hours: 96,
      seeded: progressWith(other, challengeRecordOf(isoAt(40))),
      answer: { isChallenged: () => false, isCookieDead: true },
    });

    const tries = sent.filter(({ hasCookie }) => hasCookie).map(({ hour }) => hour);
    expect(tries.slice(1).every((hour, index) => hour - (tries[index] ?? 0) >= 24)).toBe(true);
    expect(answeredPerDay(sent).every((count) => count >= 33)).toBe(true);
  });

  // The first process starts in the hold-off, so it stays logged out until the restart at hour 4.
  it('a hold-off that ends in a chain of 429 pauses, and one challenge: the login survives', async () => {
    const { sent, auth } = await simulateWorld({
      ...world,
      seeded: heldOffUntil(name, 1),
      answer: { isChallenged: challengedAt(20), isRefused: (hour) => hour < 10 },
    });

    expect(challengeHours(sent)).toHaveLength(1);
    expect(sent.filter(({ hour }) => hour > 4).every(({ hasCookie, isSearch }) => hasCookie || !isSearch)).toBe(true);
    expect(refusals(auth).filter((line) => !line.includes('held-off'))).toEqual([]);
  });

  it.each([
    ['for 12 minutes', 8.2],
    ['for the rest', 48],
  ])('a challenge, and a clock that is 14 h behind from hour 8 %s: no hold-off', async (_label, untilHour) => {
    const { sent, auth } = await simulateWorld({
      ...world,
      answer: { isChallenged: challengedAt(1) },
      clockErrorHours: (hour) => (hour >= 8 && hour < untilHour ? -14 : 0),
    });

    expect(challengeHours(sent)).toHaveLength(1);
    expect(refusals(auth)).toEqual([]);
  });

  it('two challenges in 24 h, one in each profile: the hold-off', async () => {
    const { sent, auth, files } = await simulateWorld({
      ...world,
      hours: 32,
      nameAt: (hour) => (hour < 8 ? name : other),
      answer: { isChallenged: challengedAt(1, 9) },
    });

    const [, second = 0] = challengeHours(sent);
    expect(second).toBeGreaterThanOrEqual(9);
    expect(refusals(auth).length).toBeGreaterThan(1);
    expect(sent.filter(({ hour }) => hour > second).every(({ hasCookie }) => !hasCookie)).toBe(true);
    expect(files[SYNC_PROFILE_PATHS[other].progress]?.contents).toContain('"authHoldOffUntil": "2026-09-27T21:');
  });
});
