import { SyncProgressFileSchema } from '@poe/contracts';
import type { FakeFiles, HttpPort, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LOCK_PATH } from '../chunk/lock.ts';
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
/** One rate-limit rule: the cookie is dead, and the answer still counts for the entry (AD-30). */
const DEAD_COOKIE: HttpResponse = {
  status: 200,
  headers: {
    'x-rate-limit-policy': 'trade-search',
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '30:300:60',
    'x-rate-limit-ip-state': '1:300:0',
  },
  body: JSON.stringify({ id: 'S0', complexity: 1, result: [], total: 0 }),
};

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

/** The first request after the pause goes out in its first minute: not early, and not hours late. */
function expectResumed({ until, early }: { readonly until: string; readonly early: readonly string[] }, sentAfter: readonly string[]): void {
  expect(early).toEqual([]);
  const delayMs = Date.parse(sentAfter[0] ?? '') - Date.parse(until);
  expect(delayMs).toBeGreaterThanOrEqual(0);
  expect(delayMs).toBeLessThan(60_000);
}

/** Progress, the dataset, the report, then the writes of the later chunks. */
const WRITES = [1, 2, 3, 4, 5];
const FAULTS = DIRECTIONS.flatMap(([name]) =>
  REMAINS.flatMap((leaves) => WRITES.map((failing) => ({ name, leaves, failing }))),
);

describe('a pnpm sync session and a 429 of one hour', () => {
  it.each(FAULTS)('$name: write $failing fails and leaves the $leaves file', async ({ name, leaves, failing }) => {
    const session = sessionWith(name, { isFailing: (write) => write === failing, leaves });
    const end = await session.finish();
    expect(session.failed).toHaveLength(1);
    expectResumed(end, session.sentAfter);
  });

  it.each(DIRECTIONS)('%s: leftover temporary files do not count, and the next session replaces them', async (name) => {
    const session = sessionWith(name, NO_FAULT);
    const { progress, dataset, report } = SYNC_PROFILE_PATHS[name];
    const leftovers = [progress, dataset, report].map((path) => `${path}.tmp`);
    const pause = JSON.stringify({ schemaVersion: '1.2.0', completed: [], notBefore: plusHours(NOW, 5) });
    for (const path of leftovers) {
      session.fs.setFile(path, { contents: path.startsWith(progress) ? pause : pause.slice(0, 20) });
    }
    const end = await session.finish();
    expect(session.http.requests[0]).toBeDefined();
    expect(session.err).toEqual([]);
    expect(session.fs.paths().filter((path) => path.endsWith('.tmp'))).toEqual([]);
    expectResumed(end, session.sentAfter);
  });

  it.each(DIRECTIONS)('%s: nothing can be written (P8)', async (name) => {
    const session = sessionWith(name, { isFailing: () => true });
    const end = await session.finish();
    expect(session.err[0]).toContain('disk full');
    expect(lines(session.out)).toContain(`pnpm sync: deferred until ${end.until}, 0 completed`);
    expectResumed(end, session.sentAfter);
  });

  it.each(DIRECTIONS)('%s: progress can never be written, and nothing is sent before the pause ends (P5)', async (name) => {
    const { progress } = SYNC_PROFILE_PATHS[name];
    const session = sessionWith(name, { isFailing: (_write, path) => path === progress });
    const end = await session.finish();
    expect(session.failed.length).toBeGreaterThan(1);
    expectResumed(end, session.sentAfter);
  });

  it.each(DIRECTIONS)('%s: the next chunk that can write saves the pause (P8)', async (name) => {
    const session = sessionWith(name, { isFailing: () => session.err.length === 0 });
    const end = await session.finish();
    const { progress } = SYNC_PROFILE_PATHS[name];
    expect(session.states.some((files) => files[progress]?.contents.includes(end.until))).toBe(true);
    expectResumed(end, session.sentAfter);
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

/** The hand edit of the runbook, in the progress file of each profile. */
function withoutHoldOff(files: FakeFiles): FakeFiles {
  const edited = Object.values(SYNC_PROFILE_PATHS).flatMap(({ progress }) => {
    const file = files[progress];
    if (file === undefined) {
      return [];
    }
    const parsed = SyncProgressFileSchema.parse(JSON.parse(file.contents));
    return [[progress, { contents: JSON.stringify({ ...parsed, authHoldOffUntil: undefined }) }] as const];
  });
  return { ...files, ...Object.fromEntries(edited) };
}

const failingOn = (failing: string): DiskFault => ({ isFailing: (_write, path) => path === failing });

describe.each(DIRECTIONS)('pnpm sync:batch of %s, then a new process', (own, other) => {
  const { dataset, progress } = SYNC_PROFILE_PATHS[own];

  it('P4: the dataset write fails: a new run of each profile is deferred', async () => {
    const first = batchOn(own, {}, { fault: failingOn(dataset), search: THROTTLED });
    expect(await first.run()).toBe(1);
    expect(first.err).toEqual([expect.stringContaining(`disk full: ${dataset}`)]);

    const files = await filesOf(first.fs);
    const next = [batchOn(own, files), batchOn(other, files)];
    expect(await Promise.all(next.map((batch) => batch.run()))).toEqual([0, 0]);
    const deferred = `pnpm sync:batch: deferred until ${plusHours(NOW, 1)}, 0 completed`;
    expect(next.map((batch) => batch.out)).toEqual([[deferred], [deferred]]);
    expect(next.flatMap((batch) => batch.http.requests)).toEqual([]);
  });

  it('P5, the accepted limit: progress always fails, and a new process does not know the pause', async () => {
    const first = batchOn(own, {}, { fault: failingOn(progress), search: THROTTLED });
    expect(await first.run()).toBe(1);
    expect(first.err).toEqual([expect.stringContaining(`disk full: ${progress}`)]);
    const files = await filesOf(first.fs);
    expect(files[progress]).toBeUndefined();
    expect(files[dataset]).toBeDefined();
    const next = batchOn(own, files);
    expect(await next.run()).toBe(0);
    expect(next.http.requests).not.toEqual([]);
  });

  it('P9: one failed progress write keeps the hold-off for a new process', async () => {
    let failures = 0;
    const isFailing = (_write: number, path: string): boolean => path === progress && (failures += 1) === 1;
    const first = batchOn(own, {}, { fault: { isFailing }, cookie: COOKIE, search: DEAD_COOKIE });
    expect(await first.run()).toBe(0);
    expect(failures).toBe(2);
    const next = batchOn(own, await filesOf(first.fs), { cookie: COOKIE, search: DEAD_COOKIE });
    expect(await next.run()).toBe(0);
    expect([first.probes(), next.probes()]).toEqual([1, 0]);
  });

  it('P10: a person ends a hold-off in the progress file alone, also after a failed dataset write', async () => {
    const first = batchOn(own, {}, { fault: failingOn(dataset), cookie: COOKIE, search: DEAD_COOKIE });
    expect(await first.run()).toBe(1);
    expect(first.probes()).toBe(1);

    const files = await filesOf(first.fs);
    expect(files[progress]?.contents).toContain(plusHours(NOW, 24));
    const held = batchOn(own, files, { cookie: COOKIE, search: DEAD_COOKIE });
    expect(await held.run()).toBe(0);
    expect(held.auth.map(({ line }) => line)).toEqual([expect.stringContaining('held-off')]);
    expect(held.probes()).toBe(0);

    const cleared = batchOn(own, withoutHoldOff(await filesOf(held.fs)), { cookie: COOKIE, search: DEAD_COOKIE });
    expect(await cleared.run()).toBe(0);
    expect(cleared.probes()).toBe(1);
  });
});
