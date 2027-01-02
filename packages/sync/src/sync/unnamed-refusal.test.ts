import type { HttpPort, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { SYNC_PROFILE_PATHS } from '../rare-jewels/profile-selection.ts';
import type { SyncProfileName } from '../rare-jewels/profile-selection.ts';
import { DIRECTIONS, environmentFor } from '../rare-jewels/test-support.ts';
import { RARE_SEEDS } from '../rare-jewels/triples.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor } from '../sync-batch/test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { ENTRY, LEAGUE, lines, SECOND, sessionFor } from './test-support.ts';

const HOUR_MS = 3_600_000;
const ONE_HOUR_ON = '2026-09-26T13:00:00.000Z';
const UNNAMED: HttpResponse = { status: 429, headers: {}, body: '' };
type Method = 'GET' | 'POST';

interface Options {
  readonly stopAfter: number;
  /** The nth request of `method` gets the refusal; every other one its usual answer. */
  readonly isRefused: (nth: number) => boolean;
  readonly method?: Method;
  readonly answer?: HttpResponse;
  readonly progress?: string;
}

/** The closed loop: the clock moves only by the waits of the session. */
async function loop(name: SyncProfileName, { stopAfter, isRefused, method = 'POST', answer = UNNAMED, progress }: Options) {
  const { progress: path } = SYNC_PROFILE_PATHS[name];
  const built = sessionFor({
    env: environmentFor(name),
    tracked: [ENTRY, SECOND],
    stopAfter,
    seeded: { ...RARE_SEEDS, ...(progress !== undefined && { [path]: { contents: progress } }) },
  });
  const sentAt: number[] = [];
  const http: HttpPort = {
    send(request) {
      if (request.method !== method) {
        return built.http.send(request);
      }
      sentAt.push(Date.parse(built.clock.now()));
      return isRefused(sentAt.length) ? Promise.resolve(answer) : built.http.send(request);
    },
  };
  expect(await syncSessionCommand({ ...built.deps, http })).toBe(0);
  return {
    hours: sentAt.slice(1).map((at, index) => (at - (sentAt[index] ?? 0)) / HOUR_MS),
    sent: sentAt.length,
    out: lines(built.out),
    progress: (await built.fs.readTextFile(path)) ?? '',
  };
}

const isAlways = (): boolean => true;

const rule = (limit: string, state: string): Record<string, string> => ({
  'x-rate-limit-policy': 'short-policy',
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': limit,
  'x-rate-limit-ip-state': state,
});

describe.each(DIRECTIONS)('%s: a 429 that names no wait (AD-8)', (name) => {
  it.each(['POST', 'GET'] as const)('each %s is refused: 1 h, then doubled, up to 6 h', async (method) => {
    const { hours } = await loop(name, { stopAfter: 6, isRefused: isAlways, method });

    expect(hours).toEqual([1, 2, 4, 6, 6]);
  });

  it.each([
    ['a 429 that names 1 s', { status: 429, headers: { 'retry-after': '1' }, body: '' }],
    ['a 429 with a short window', { status: 429, headers: rule('12:4:10', '12:4:0'), body: '' }],
  ])('%s, again and again: 36 s between the requests, on a search and on the league check', async (_label, answer) => {
    const refused = { stopAfter: 4, isRefused: isAlways, answer };
    const search = await loop(name, refused);
    const check = await loop(name, { ...refused, method: 'GET' });

    expect(search.hours).toEqual([0.01, 0.01, 0.01]);
    expect(check.hours).toEqual([0.01, 0.01, 0.01]);
  });

  it.each([
    ['only zeros', rule('0:0:0', '0:0:0')],
    ['a short rule', rule('5:10:60', '1:10:0')],
  ])('a 503 with %s, again and again: 36 s, then doubled, on a search and on the league check', async (_label, headers) => {
    const refused = { stopAfter: 4, isRefused: isAlways, answer: { status: 503, headers, body: '' } };
    const search = await loop(name, refused);
    const check = await loop(name, { ...refused, method: 'GET' });

    expect(search.hours).toEqual([0.01, 0.02, 0.04]);
    expect(check.hours).toEqual([0.01, 0.02, 0.04]);
  });

  it('a normal answer ends the count', async () => {
    const { hours } = await loop(name, { stopAfter: 5, isRefused: (nth) => nth !== 3 });

    expect(hours.slice(0, 2)).toEqual([1, 2]);
    expect(hours[2]).toBeLessThan(1);
    expect(hours[3]).toBe(1);
  });

  it('the pause is saved, and a new process sends nothing before its end', async () => {
    const first = await loop(name, { stopAfter: 1, isRefused: isAlways });
    expect(JSON.parse(first.progress)).toMatchObject({ notBefore: ONE_HOUR_ON });

    const next = await loop(name, { stopAfter: 1, isRefused: isAlways, progress: first.progress });

    expect(next.sent).toBe(0);
    expect(next.out).toContain(`pnpm sync: deferred until ${ONE_HOUR_ON}, 0 completed`);
  });

  it('sync:batch saves the same pause, and the next run is deferred', async () => {
    const environment = environmentFor(name);
    const first = dependenciesFor(LEAGUE, { env: environment, seeded: RARE_SEEDS, answers: { search: UNNAMED } });
    expect(await syncCommand(first.deps)).toBe(0);
    const { progress } = SYNC_PROFILE_PATHS[name];
    const contents = (await first.fs.readTextFile(progress)) ?? '';
    expect(JSON.parse(contents)).toMatchObject({ notBefore: ONE_HOUR_ON });

    const next = dependenciesFor(LEAGUE, { env: environment, seeded: { ...RARE_SEEDS, [progress]: { contents } } });
    expect(await syncCommand(next.deps)).toBe(0);
    expect(next.http.requests).toEqual([]);
  });
});
