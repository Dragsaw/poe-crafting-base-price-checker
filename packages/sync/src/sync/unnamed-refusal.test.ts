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
  readonly progress?: string;
}

/** The closed loop: the clock moves only by the waits of the session. */
async function loop(name: SyncProfileName, { stopAfter, isRefused, method = 'POST', progress }: Options) {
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
      return isRefused(sentAt.length) ? Promise.resolve(UNNAMED) : built.http.send(request);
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

describe.each(DIRECTIONS)('%s: a 429 that names no wait (AD-8)', (name) => {
  it.each(['POST', 'GET'] as const)('each %s is refused: 1 h, then doubled, up to 6 h', async (method) => {
    const { hours } = await loop(name, { stopAfter: 6, isRefused: isAlways, method });

    expect(hours).toEqual([1, 2, 4, 6, 6]);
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
