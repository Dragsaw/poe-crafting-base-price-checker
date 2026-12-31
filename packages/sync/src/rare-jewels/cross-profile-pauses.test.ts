import { SyncProgressFileSchema, SyncReportFileSchema } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LOCK_PATH, serialiseLock } from '../chunk/lock.ts';
import { syncCommand } from '../sync-batch.ts';
import { CONTACT, dependenciesFor, LEAGUE, NOW } from '../sync-batch/test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { sessionFor } from '../sync/test-support.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { USER_AGENT_ENV_VAR } from '../trade/user-agent.ts';
import { SYNC_PROFILE_PATHS } from './profile-selection.ts';
import { batchUnder, DIRECTIONS, progressText, RARE_PATHS } from './test-support.ts';

const PAST = '2026-09-26T11:59:59.000Z';
const SOON = '2026-09-26T12:30:00.000Z';
const LATER = '2026-09-26T13:00:00.000Z';
const COOKIE = { [SESSION_COOKIE_ENV_VAR]: 'k'.repeat(32) };
const REFUSED = progressText({ notBefore: 'soon' });

const progressOf = (name: keyof typeof SYNC_PROFILE_PATHS): string => SYNC_PROFILE_PATHS[name].progress;

describe.each(DIRECTIONS)('a %s run beside the files of %s (E01-REQ-09, INV-7)', (own, other) => {
  it('a fresh shared lock: busy, no request (INV-14)', async () => {
    const lock = serialiseLock({ pid: 7, startedAt: '2026-09-26T11:00:00.000Z' });
    const { deps, http, out } = batchUnder(own, { seeded: { [LOCK_PATH]: { contents: lock } } });

    expect(await syncCommand(deps)).toBe(0);

    expect(out).toEqual(['pnpm sync:batch: busy, 0 completed']);
    expect(http.requests).toEqual([]);
  });

  it.each([
    ['no own file', undefined],
    ['an own file with a past pause', progressText({ notBefore: PAST })],
  ])('a live pause only in the other file defers, with %s; both files keep their bytes', async (_label, ownText) => {
    const paused = progressText({ notBefore: LATER });
    const { deps, fs, http, out, logs, writes } = batchUnder(own, {
      seeded: {
        [progressOf(other)]: { contents: paused },
        ...(ownText !== undefined && { [progressOf(own)]: { contents: ownText } }),
      },
    });

    expect(await syncCommand(deps)).toBe(0);

    expect(out).toEqual([`pnpm sync:batch: deferred until ${LATER}, 0 completed`]);
    expect(logs).toEqual([expect.stringContaining(`until ${LATER} in ${progressOf(other)}`)]);
    expect(http.requests).toEqual([]);
    expect(writes).toEqual([]);
    expect(await fs.readTextFile(progressOf(other))).toBe(paused);
    expect(await fs.readTextFile(progressOf(own))).toBe(ownText);
  });

  it.each([
    [SOON, LATER],
    [LATER, SOON],
  ])('two pauses, own %s and other %s: the later one wins', async (ownUntil, otherUntil) => {
    const { deps, out } = batchUnder(own, {
      seeded: {
        [progressOf(own)]: { contents: progressText({ notBefore: ownUntil }) },
        [progressOf(other)]: { contents: progressText({ notBefore: otherUntil }) },
      },
    });

    await syncCommand(deps);

    expect(out).toEqual([`pnpm sync:batch: deferred until ${LATER}, 0 completed`]);
  });

  it('with no hold-off the cookie is probed', async () => {
    const { deps, http } = batchUnder(own, { env: COOKIE });

    await syncCommand(deps);

    expect(http.requests.some((request) => request.headers['cookie'] !== undefined)).toBe(true);
  });

  it.each([
    ['only in the other file', undefined, LATER],
    ['in both files, the other one later', SOON, LATER],
    ['in both files, the own one later', LATER, SOON],
  ])('a live hold-off %s: held-off until the later time, no probe', async (_label, ownUntil, otherUntil) => {
    const { deps, http, auth, out } = batchUnder(own, {
      env: COOKIE,
      seeded: {
        ...(ownUntil !== undefined && {
          [progressOf(own)]: { contents: progressText({ authHoldOffUntil: ownUntil }) },
        }),
        [progressOf(other)]: { contents: progressText({ authHoldOffUntil: otherUntil }) },
      },
    });

    expect(await syncCommand(deps)).toBe(0);

    expect(out[0]).toContain('completed');
    expect(auth.map(({ line }) => line)).toEqual([
      expect.stringContaining(`unauthenticated (held-off): until ${LATER}`),
    ]);
    expect(http.requests.length).toBeGreaterThan(1);
    expect(http.requests.filter((request) => request.headers['cookie'] !== undefined)).toEqual([]);
  });

  it.each([
    ['no own file', undefined],
    ['an own file', progressText()],
  ])('a complete run with %s copies neither value of the other file, and leaves it alone', async (_label, ownText) => {
    const otherText = progressText({ notBefore: PAST, authHoldOffUntil: LATER });
    const { deps, fs, out } = batchUnder(own, {
      env: COOKIE,
      seeded: {
        [progressOf(other)]: { contents: otherText },
        ...(ownText !== undefined && { [progressOf(own)]: { contents: ownText } }),
      },
    });

    await syncCommand(deps);

    expect(out[0]).toMatch(/^pnpm sync:batch: completed/);
    const progress = SyncProgressFileSchema.parse(JSON.parse((await fs.readTextFile(progressOf(own))) ?? ''));
    expect(progress).not.toHaveProperty('notBefore');
    expect(progress).not.toHaveProperty('authHoldOffUntil');
    expect(await fs.readTextFile(progressOf(other))).toBe(otherText);
  });

  it.each([
    ['absent', undefined],
    ['past', progressText({ notBefore: PAST, authHoldOffUntil: PAST })],
  ])('an %s other file: a normal run', async (_label, contents) => {
    const { deps, out } = batchUnder(own, {
      seeded: contents === undefined ? {} : { [progressOf(other)]: { contents } },
    });

    expect(await syncCommand(deps)).toBe(0);
    expect(out[0]).toMatch(/^pnpm sync:batch: completed/);
  });

  it.each([
    ['not JSON', '{not json'],
    ['refused by the schema', REFUSED],
  ])('an other file that is %s: an error that names it, no request, no progress write', async (_label, contents) => {
    const ownText = progressText();
    const { deps, fs, http, err, logs, writes } = batchUnder(own, {
      seeded: { [progressOf(own)]: { contents: ownText }, [progressOf(other)]: { contents } },
    });

    expect(await syncCommand(deps)).toBe(1);

    expect(err).toEqual([expect.stringContaining(`${progressOf(other)}: `)]);
    expect(http.requests).toEqual([]);
    expect(logs).toEqual([]);
    const { report: reportPath } = SYNC_PROFILE_PATHS[own];
    expect(writes).toEqual([reportPath]);
    expect(await fs.readTextFile(progressOf(own))).toBe(ownText);
    expect(await fs.readTextFile(progressOf(other))).toBe(contents);
    const report = SyncReportFileSchema.parse(JSON.parse((await fs.readTextFile(reportPath)) ?? ''));
    expect(report.records).toEqual([
      expect.objectContaining({ kind: 'run-failure', reason: 'unrecoverable-error' }),
    ]);
    expect(report.records[0]).toHaveProperty('message', expect.stringContaining(progressOf(other)));
  });

  it('an own live pause beside an invalid other file: deferred, and one log line names the file', async () => {
    const { deps, http, out, logs, writes } = batchUnder(own, {
      seeded: {
        [progressOf(own)]: { contents: progressText({ notBefore: LATER }) },
        [progressOf(other)]: { contents: REFUSED },
      },
    });

    expect(await syncCommand(deps)).toBe(0);

    expect(out).toEqual([`pnpm sync:batch: deferred until ${LATER}, 0 completed`]);
    expect(http.requests).toEqual([]);
    expect(writes).toEqual([]);
    expect(logs).toEqual([
      `sync: a previous chunk set a pause until ${LATER} (a 429, a rejected request or a failed login); nothing sent this invocation`,
      expect.stringContaining(`sync: ${progressOf(other)}: invalid`),
    ]);
  });

  it('an invalid own file beside a live pause in the other file: deferred, and a log line names the own file', async () => {
    const { deps, http, out, logs, writes } = batchUnder(own, {
      seeded: {
        [progressOf(own)]: { contents: REFUSED },
        [progressOf(other)]: { contents: progressText({ notBefore: LATER }) },
      },
    });

    expect(await syncCommand(deps)).toBe(0);

    expect(out).toEqual([`pnpm sync:batch: deferred until ${LATER}, 0 completed`]);
    expect(http.requests).toEqual([]);
    expect(writes).toEqual([]);
    expect(logs).toHaveLength(2);
    expect(logs[1]).toContain(`sync: ${progressOf(own)}: invalid`);
  });

  it('two invalid files: the error names the own one, and one log line names the other', async () => {
    const { deps, http, err, logs } = batchUnder(own, {
      seeded: { [progressOf(own)]: { contents: REFUSED }, [progressOf(other)]: { contents: REFUSED } },
    });

    expect(await syncCommand(deps)).toBe(1);

    expect(err).toEqual([expect.stringContaining(`${progressOf(own)}: invalid`)]);
    expect(logs).toEqual([expect.stringContaining(`sync: ${progressOf(other)}: invalid`)]);
    expect(http.requests).toEqual([]);
  });

  it('a stale lock and a live pause only in the other file: only the own report is written', async () => {
    const ownText = progressText();
    const paused = progressText({ notBefore: LATER });
    const { deps, fs, http, out, writes } = batchUnder(own, {
      seeded: {
        [LOCK_PATH]: { contents: serialiseLock({ pid: 7, startedAt: '2026-09-26T05:00:00.000Z' }) },
        [progressOf(own)]: { contents: ownText },
        [progressOf(other)]: { contents: paused },
      },
    });

    expect(await syncCommand(deps)).toBe(0);

    expect(out).toEqual([`pnpm sync:batch: deferred until ${LATER}, 0 completed`]);
    expect(http.requests).toEqual([]);
    expect(writes.filter((path) => !path.endsWith('.lock'))).toEqual([SYNC_PROFILE_PATHS[own].report]);
    expect(await fs.readTextFile(progressOf(own))).toBe(ownText);
    expect(await fs.readTextFile(progressOf(other))).toBe(paused);
  });
});

describe('the default profile after a switch back (E01-REQ-09, INV-7)', () => {
  const seeded = { [RARE_PATHS.progress]: { contents: progressText({ notBefore: LATER }) } };

  it('sync:batch with the setting unset obeys the pause of the rare jewels', async () => {
    const { deps, http, out } = dependenciesFor(LEAGUE, { seeded });

    expect(await syncCommand(deps)).toBe(0);

    expect(out).toEqual([`pnpm sync:batch: deferred until ${LATER}, 0 completed`]);
    expect(http.requests).toEqual([]);
  });

  it('sync with the setting unset waits for it and sends nothing before', async () => {
    const { deps, http, out, sleeps } = sessionFor({ seeded, env: { [USER_AGENT_ENV_VAR]: CONTACT }, stopAfter: 2 });
    let requestsAtFirstSleep: number | undefined;

    expect(
      await syncSessionCommand({
        ...deps,
        sleep: (ms, signal) => {
          requestsAtFirstSleep ??= http.requests.length;
          return deps.sleep(ms, signal);
        },
      }),
    ).toBe(0);

    expect(out.slice(0, 2)).toEqual([
      { line: `pnpm sync: deferred until ${LATER}, 0 completed`, at: NOW },
      { line: `pnpm sync: waiting until ${LATER} (a trade penalty)`, at: NOW },
    ]);
    expect(sleeps[0]).toBe(Date.parse(LATER) - Date.parse(NOW));
    expect(requestsAtFirstSleep).toBe(0);
  });

  it('sync with the setting unset names an invalid file of the rare jewels and sends nothing', async () => {
    const { deps, http, err } = sessionFor({ seeded: { [RARE_PATHS.progress]: { contents: REFUSED } } });

    expect(await syncSessionCommand(deps)).toBe(0);

    expect(err).toEqual([expect.stringContaining(`${RARE_PATHS.progress}: invalid`)]);
    expect(http.requests).toEqual([]);
  });
});
