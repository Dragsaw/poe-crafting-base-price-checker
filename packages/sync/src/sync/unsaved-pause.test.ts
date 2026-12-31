import type { FakeFiles, HttpPort, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LOCK_PATH } from '../chunk/lock.ts';
import { PAUSE_PATH } from '../chunk/run-chunk/pause-store.ts';
import { SYNC_PROFILE_PATHS } from '../rare-jewels/profile-selection.ts';
import type { SyncProfileName } from '../rare-jewels/profile-selection.ts';
import { DIRECTIONS, environmentFor } from '../rare-jewels/test-support.ts';
import { RARE_SEEDS } from '../rare-jewels/triples.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor } from '../sync-batch/test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { faultyDisk, filesOf, NO_FAULT, REMAINS } from '../test-support/faulty-disk.ts';
import type { DiskFault } from '../test-support/faulty-disk.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { ENTRY, LEAGUE, lines, NOW, SECOND, sessionFor } from './test-support.ts';

const HOUR_MS = 3_600_000;
const plusHours = (at: string, hours: number): string => new Date(Date.parse(at) + hours * HOUR_MS).toISOString();
const THROTTLED: HttpResponse = { status: 429, headers: { 'retry-after': '3600' }, body: '' };
const COOKIE = { [SESSION_COOKIE_ENV_VAR]: 'k'.repeat(32) };

/** A session whose first pricing search answers 429. It keeps the time of each request after that. */
function sessionWith(name: SyncProfileName, fault: DiskFault) {
  const built = sessionFor({ env: environmentFor(name), tracked: [ENTRY, SECOND], stopAfter: 5, seeded: RARE_SEEDS });
  const throttled: string[] = [];
  const sentAfter: string[] = [];
  const http: HttpPort = {
    async send(request) {
      const answer = await built.http.send(request);
      if (throttled.length > 0) {
        sentAfter.push(built.clock.now());
        return answer;
      }
      if (request.method !== 'POST') {
        return answer;
      }
      throttled.push(built.clock.now());
      return THROTTLED;
    },
  };
  const disk = faultyDisk(built.fs, built.clock, fault);
  /** Runs it to its end, and gives the end of the pause and the requests that did not wait for it. */
  const finish = async () => {
    expect(await syncSessionCommand({ ...built.deps, fs: disk.fs, http })).toBe(0);
    expect(throttled).toHaveLength(1);
    const until = plusHours(throttled[0] ?? '', 1);
    return { until, early: sentAfter.filter((at) => Date.parse(at) < Date.parse(until)) };
  };
  return { ...built, ...disk, sentAfter, finish };
}

/** Progress, the dataset, the report, then the writes of the later chunks. */
const WRITES = [1, 2, 3, 4, 5];
const FAULTS = DIRECTIONS.flatMap(([name]) =>
  REMAINS.flatMap((leaves) => WRITES.map((failing) => ({ name, leaves, failing }))),
);

describe('a pnpm sync session and a 429 of one hour', () => {
  it.each(FAULTS)('$name: write $failing fails and leaves the $leaves file', async ({ name, leaves, failing }) => {
    const session = sessionWith(name, { isFailing: (write) => write === failing, leaves });
    const { early } = await session.finish();
    expect(session.failed).toHaveLength(1);
    expect(early).toEqual([]);
  });

  it.each(DIRECTIONS)('%s: nothing can be written (P8)', async (name) => {
    const session = sessionWith(name, { isFailing: () => true });
    const { until, early } = await session.finish();
    expect(session.err[0]).toContain('disk full');
    expect(lines(session.out)).toContain(`pnpm sync: deferred until ${until}, 0 completed`);
    expect(session.sentAfter.length).toBeGreaterThan(0);
    expect(early).toEqual([]);
  });

  it.each(DIRECTIONS)('%s: the next chunk that can write saves the pause (P8)', async (name) => {
    const session = sessionWith(name, { isFailing: () => session.err.length === 0 });
    const { until, early } = await session.finish();
    const { progress } = SYNC_PROFILE_PATHS[name];
    expect(session.states.some((files) => files[progress]?.contents.includes(until))).toBe(true);
    expect(early).toEqual([]);
  });
});

interface BatchOptions {
  readonly fault?: DiskFault;
  readonly cookie?: Readonly<Record<string, string>>;
  readonly search?: HttpResponse;
}

/** One `sync:batch` process that finds `files` on the disk. */
function batchOn(name: SyncProfileName, files: FakeFiles, { fault = NO_FAULT, cookie = {}, search }: BatchOptions = {}) {
  const built = dependenciesFor(LEAGUE, {
    env: { ...environmentFor(name), ...cookie },
    seeded: { ...RARE_SEEDS, ...Object.fromEntries(Object.entries(files).filter(([path]) => path !== LOCK_PATH)) },
    ...(search !== undefined && { answers: { search } }),
  });
  const { fs } = faultyDisk(built.fs, built.deps.clock, fault);
  return {
    ...built,
    fs,
    run: () => syncCommand({ ...built.deps, fs }),
    probes: () => built.http.requests.filter((request) => request.headers['cookie'] !== undefined).length,
  };
}

const failingOn = (failing: string): DiskFault => ({ isFailing: (_write, path) => path === failing });

describe.each(DIRECTIONS)('pnpm sync:batch of %s, then a new process', (own, other) => {
  const { dataset, progress } = SYNC_PROFILE_PATHS[own];

  it.each([
    { label: 'P4: the dataset write', path: dataset, isInPauseFile: false },
    { label: 'P5: each progress write', path: progress, isInPauseFile: true },
  ])('$label fails: a new run of each profile is deferred', async ({ path, isInPauseFile }) => {
    const first = batchOn(own, {}, { fault: failingOn(path), search: THROTTLED });
    expect(await first.run()).toBe(1);
    expect(first.err).toEqual([expect.stringContaining(`disk full: ${path}`)]);
    expect(await first.fs.exists(PAUSE_PATH)).toBe(isInPauseFile);

    const files = await filesOf(first.fs);
    const next = [batchOn(own, files), batchOn(other, files)];
    expect(await Promise.all(next.map((batch) => batch.run()))).toEqual([0, 0]);
    const deferred = `pnpm sync:batch: deferred until ${plusHours(NOW, 1)}, 0 completed`;
    expect(next.map((batch) => batch.out)).toEqual([[deferred], [deferred]]);
    expect(next.flatMap((batch) => batch.http.requests)).toEqual([]);
  });

  it('P9, P10: a hold-off that progress did not take stops the next probe, then moves to progress', async () => {
    const first = batchOn(own, {}, { fault: failingOn(progress), cookie: COOKIE });
    expect(await first.run()).toBe(1);
    // The fake answers the probe like the baseline, so the cookie is not elevated.
    expect(first.probes()).toBe(1);
    expect(await first.fs.exists(PAUSE_PATH)).toBe(true);

    const next = batchOn(own, await filesOf(first.fs), { cookie: COOKIE });
    expect(await next.run()).toBe(0);
    expect(next.auth.map(({ line }) => line)).toEqual([expect.stringContaining('held-off')]);
    expect(next.probes()).toBe(0);
    expect(await next.fs.readTextFile(progress)).toContain(plusHours(NOW, 24));
    expect(await next.fs.exists(PAUSE_PATH)).toBe(false);
  });
});
