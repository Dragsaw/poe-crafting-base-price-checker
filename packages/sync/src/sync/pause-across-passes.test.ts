import { SyncReportFileSchema } from '@poe/contracts';
import type { FakeFiles, HttpPort, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LOCK_PATH, serialiseLock } from '../chunk/lock.ts';
import { SYNC_PROFILE_PATHS } from '../rare-jewels/profile-selection.ts';
import type { SyncProfileName } from '../rare-jewels/profile-selection.ts';
import { DIRECTIONS, environmentFor } from '../rare-jewels/test-support.ts';
import { RARE_SEEDS } from '../rare-jewels/triples.test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { faultyDisk } from '../test-support/faulty-disk.ts';
import { ENTRY, NOW, SECOND, sessionFor } from './test-support.ts';

const HOUR_MS = 3_600_000;
const THROTTLED: HttpResponse = { status: 429, headers: { 'retry-after': '3600' }, body: '' };

interface Script {
  readonly stopAfter: number;
  /** The nth request of this method answers 429. */
  readonly throttled: { readonly method: string; readonly nth: number };
  readonly isFailing: (path: string, isStopped: boolean) => boolean;
  /** In place of the 429. */
  readonly answer?: HttpResponse;
}

/** A session with one 429 and a disk that fails from then on, as `isFailing` says. */
function sessionWith(name: SyncProfileName, { stopAfter, throttled, isFailing, answer: refusal = THROTTLED }: Script) {
  const built = sessionFor({ env: environmentFor(name), tracked: [ENTRY, SECOND], stopAfter, seeded: RARE_SEEDS });
  const counts = new Map<string, number>();
  const sent: { readonly method: string; readonly at: number }[] = [];
  let throttledAt: number | undefined;
  const http: HttpPort = {
    async send(request) {
      const { method } = request;
      const at = Date.parse(built.clock.now());
      const nth = (counts.get(method) ?? 0) + 1;
      counts.set(method, nth);
      const answer = await built.http.send(request);
      if (throttledAt !== undefined) {
        sent.push({ method, at });
        return answer;
      }
      if (method !== throttled.method || nth !== throttled.nth) {
        return answer;
      }
      throttledAt = at;
      return refusal;
    },
  };
  const disk = faultyDisk(built.fs, built.clock, {
    isFailing: (_write, path) => throttledAt !== undefined && isFailing(path, built.controller.signal.aborted),
  });
  const run = async (): Promise<number> => {
    expect(await syncSessionCommand({ ...built.deps, fs: disk.fs, http })).toBe(0);
    return (throttledAt ?? NaN) + HOUR_MS;
  };
  /** Each request after the 429. */
  return { ...built, disk, sent, run };
}

const triples = (JSON.parse(RARE_SEEDS[SYNC_PROFILE_PATHS['rare-jewels'].tracked]?.contents ?? '') as { readonly entries: readonly { readonly status: string }[] }).entries;
const PASS_SIZE: Readonly<Record<SyncProfileName, number>> = {
  'crafting-bases': 2,
  'rare-jewels': triples.filter(({ status }) => status === 'active').length,
};

function failsOnce(target: string): Script['isFailing'] {
  let isDone = false;
  return (path) => {
    const isFailing = !isDone && path === target;
    isDone ||= isFailing;
    return isFailing;
  };
}

describe.each(DIRECTIONS)('%s: a new pass, a 429 and one failed write', (name) => {
  const { dataset, report } = SYNC_PROFILE_PATHS[name];
  const size = PASS_SIZE[name];
  /** One pass, the failed chunk, then the next pass. */
  const stopAfter = 2 * size + 1;

  it.each([dataset, report])('a 429 on the league check, %s fails: the check runs again before any price', async (target) => {
    const throttled = { method: 'GET', nth: 2 };
    const { disk, sent, run } = sessionWith(name, { stopAfter, throttled, isFailing: failsOnce(target) });
    const until = await run();
    expect(disk.failed).toEqual([target]);
    expect(sent.map(({ method }) => method)).toEqual(['GET', ...Array.from({ length: size }, () => 'POST')]);
    expect(sent[0]?.at).toBeGreaterThanOrEqual(until);
    expect(sent[0]?.at).toBeLessThan(until + 60_000);
  });

  it.each([
    ['a 403', { status: 403, headers: {}, body: '' }, 6 * HOUR_MS],
    ['an unusable body', { status: 200, headers: {}, body: '{}' }, 0],
  ])('%s on the league check, and no failed write: the check runs again before any price', async (_label, answer, pauseMs) => {
    const { sent, run } = sessionWith(name, { stopAfter, throttled: { method: 'GET', nth: 2 }, isFailing: () => false, answer });
    const refusedAt = (await run()) - HOUR_MS;
    expect(sent.map(({ method }) => method)).toEqual(['GET', ...Array.from({ length: size }, () => 'POST')]);
    expect(sent[0]?.at).toBeGreaterThanOrEqual(refusedAt + pauseMs);
  });

  it('a 429 on the first price: the report counts the requests of the new pass alone', async () => {
    const throttled = { method: 'POST', nth: size + 1 };
    const { fs, disk, run } = sessionWith(name, { stopAfter, throttled, isFailing: failsOnce(dataset) });
    await run();
    expect(disk.failed).toEqual([dataset]);
    const { figures } = SyncReportFileSchema.parse(JSON.parse((await fs.readTextFile(report)) ?? ''));
    expect(figures.requestsBySource).toEqual({ 'league-validation': 1, 'session-probe': 0, 'tracked-list': size });
  });
});

describe.each(DIRECTIONS)('%s: a session that stops with a pause only in memory', (name) => {
  const { progress } = SYNC_PROFILE_PATHS[name];
  /** The disk is full until the stop signal. */
  const script: Script = { stopAfter: 1, throttled: { method: 'POST', nth: 1 }, isFailing: (_path, isStopped) => !isStopped };

  it('saves it under the lock, and a new session waits for it', async () => {
    const first = sessionWith(name, script);
    const until = new Date(await first.run()).toISOString();
    expect(JSON.parse((await first.fs.readTextFile(progress)) ?? '')).toMatchObject({ completed: [], notBefore: until });
    expect(await first.fs.exists(LOCK_PATH)).toBe(false);

    const contents = (await first.fs.readTextFile(progress)) ?? '';
    const seeded: FakeFiles = { ...RARE_SEEDS, [progress]: { contents } };
    const next = sessionFor({ env: environmentFor(name), tracked: [ENTRY], stopAfter: 1, seeded });
    await syncSessionCommand(next.deps);
    expect(next.out.map(({ line }) => line)).toContain(`pnpm sync: deferred until ${until}, 0 completed`);
    expect(next.http.requests).toEqual([]);
  });

  it('leaves the lock and the progress of another run alone', async () => {
    const session = sessionWith(name, script);
    const lock = serialiseLock({ pid: 7, startedAt: NOW });
    session.controller.signal.addEventListener('abort', () => {
      session.fs.setFile(LOCK_PATH, { contents: lock });
    });
    await session.run();
    expect(await session.fs.readTextFile(LOCK_PATH)).toBe(lock);
    expect(await session.fs.exists(progress)).toBe(false);
  });
});

it('a session that stops with nothing in memory writes nothing at the stop', async () => {
  const { fs, clock, deps, controller } = sessionFor({ tracked: [ENTRY], stopAfter: 1 });
  const disk = faultyDisk(fs, clock, { isFailing: () => controller.signal.aborted });
  expect(await syncSessionCommand({ ...deps, fs: disk.fs })).toBe(0);
  expect(disk.failed).toEqual([]);
});
