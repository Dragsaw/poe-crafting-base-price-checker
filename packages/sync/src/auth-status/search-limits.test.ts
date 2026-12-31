import { createFakeClockPort, createFakeFilesystemPort } from '@poe/contracts';
import type { FilesystemPort, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LOCK_PATH, serialiseLock } from '../chunk/lock.ts';
import { CRAFTING_PATHS, environmentFor, progressText, RARE_PATHS } from '../rare-jewels/test-support.ts';
import { CANARY, leaksIn } from '../session-auth-canary/test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor } from '../sync-batch/test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { ENTRY, LEAGUE, NO_RESULTS, NOW, SECOND, sessionFor } from '../sync/test-support.ts';
import { createPacingState } from '../trade/client.ts';
import { SEARCH_LANE, tradeSearchUrl } from '../trade/endpoints.ts';
import { recordObservation } from '../trade/ledger.ts';
import { parseRateLimitHeaders } from '../trade/rate-limit-headers.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { authStatusCommand } from './auth-status.ts';
import { searchLimitsOf } from './search-limits.ts';
import type { SearchLimits } from './search-limits.ts';
import { AUTH_STATUS_PATH, createSettleRecorder } from './status-file.ts';

const LATER = '2026-09-26T13:00:00.000Z';
const HEADERS = {
  'x-rate-limit-policy': 'search-policy',
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '8:10:60,15:60:300',
  'x-rate-limit-ip-state': '1:10:0,1:60:0',
};
const LIVE_HEADERS = {
  ...HEADERS,
  'x-rate-limit-rules': 'Ip,Account',
  'x-rate-limit-account': '3:5:60',
  'x-rate-limit-account-state': '1:5:0',
};
const IP_RULE = { name: 'Ip', limits: [{ hits: 8, seconds: 10 }, { hits: 15, seconds: 60 }] };
const ACCOUNT_RULE = { name: 'Account', limits: [{ hits: 3, seconds: 5 }] };
const STORED: SearchLimits = { at: '2026-09-25T00:00:00.000Z', rules: [{ name: 'Old', limits: [{ hits: 1, seconds: 2 }] }] };
const NEWER: SearchLimits = { ...STORED, at: NOW };
const OUTCOME = { at: NOW, command: 'pnpm sync', line: 'unauthenticated (expired): e', outcome: 'expired', evidence: 'e' };
const STORED_TEXT = `${JSON.stringify({ ...OUTCOME, searchLimits: STORED }, undefined, 2)}\n`;

const search = (status: number, headers: Record<string, string>, body = NO_RESULTS): HttpResponse => ({
  status,
  headers,
  body,
});

async function statusFile(fs: FilesystemPort): Promise<unknown> {
  const text = await fs.readTextFile(AUTH_STATUS_PATH);
  return text === undefined ? undefined : (JSON.parse(text) as unknown);
}

function recorderOn(fs: FilesystemPort) {
  const recorder = createSettleRecorder({ fs, clock: createFakeClockPort(NOW) }, 'pnpm sync', () => {});
  return {
    ...recorder,
    expire: () => {
      recorder.onSettle(OUTCOME.line, { outcome: 'expired', evidence: OUTCOME.evidence });
    },
  };
}

describe('the limits of the last search answer (E01-REQ-10)', () => {
  it('keeps the rules of that answer only, with its time', () => {
    const pacing = createPacingState();
    pacing.lanePolicies.set(SEARCH_LANE, 'search-policy');
    pacing.ledger = recordObservation(pacing.ledger, parseRateLimitHeaders(LIVE_HEADERS), NOW);
    pacing.ledger = recordObservation(pacing.ledger, parseRateLimitHeaders(HEADERS), LATER);

    expect(searchLimitsOf(pacing)).toEqual({ at: LATER, rules: [IP_RULE] });
  });

  it('is undefined before a search answer named a policy', () => {
    const pacing = createPacingState();
    pacing.lanePolicies.set('another-lane', 'search-policy');
    pacing.ledger = recordObservation(pacing.ledger, parseRateLimitHeaders(HEADERS), NOW);

    expect(searchLimitsOf(pacing)).toBeUndefined();
  });
});

describe('the status file with two halves (E01-REQ-10)', () => {
  it('limits, then an outcome, then limits: the outcome and the newest limits', async () => {
    const fs = createFakeFilesystemPort();
    const recorder = recorderOn(fs);

    recorder.recordLimits(STORED);
    await recorder.flushed();
    expect(await statusFile(fs)).toEqual({ searchLimits: STORED });
    recorder.expire();
    await recorder.flushed();
    expect(await statusFile(fs)).toEqual({ ...OUTCOME, searchLimits: STORED });
    recorder.recordLimits(NEWER);
    await recorder.flushed();

    expect(await statusFile(fs)).toEqual({ ...OUTCOME, searchLimits: NEWER });
  });

  it('a limits write queued behind an outcome write that has not ended: both stay', async () => {
    const fs = createFakeFilesystemPort({ [AUTH_STATUS_PATH]: { contents: STORED_TEXT } });
    const gate = Promise.withResolvers<undefined>();
    let writes = 0;
    const recorder = recorderOn({
      ...fs,
      writeTextFile: async (path, contents) => {
        writes += 1;
        if (writes === 1) {
          await gate.promise;
        }
        await fs.writeTextFile(path, contents);
      },
    });

    recorder.expire();
    recorder.recordLimits(NEWER);
    gate.resolve(undefined);
    await recorder.flushed();

    expect(writes).toBe(2);
    expect(await statusFile(fs)).toEqual({ ...OUTCOME, searchLimits: NEWER });
  });

  it('limits of the answer already recorded are not written again', async () => {
    const fs = createFakeFilesystemPort();
    const recorder = recorderOn(fs);
    recorder.recordLimits(NEWER);
    await recorder.flushed();
    await fs.deleteFile(AUTH_STATUS_PATH);

    recorder.recordLimits({ ...NEWER });
    recorder.recordLimits(undefined);
    await recorder.flushed();

    expect(await fs.exists(AUTH_STATUS_PATH)).toBe(false);
  });

  it('a file that cannot be read: the limits write is skipped, the outcome is written', async () => {
    const fs = createFakeFilesystemPort({ [AUTH_STATUS_PATH]: { contents: STORED_TEXT } });
    const recorder = recorderOn({ ...fs, readTextFile: () => Promise.reject(new Error('EACCES')) });

    recorder.recordLimits(NEWER);
    await expect(recorder.flushed()).resolves.toBeUndefined();
    expect(await fs.readTextFile(AUTH_STATUS_PATH)).toBe(STORED_TEXT);
    recorder.expire();
    await recorder.flushed();

    expect(await statusFile(fs)).toEqual(OUTCOME);
  });

  it('a failed limits write never rejects, and the next chunk tries again', async () => {
    const fs = createFakeFilesystemPort();
    let isFull = true;
    const recorder = recorderOn({
      ...fs,
      writeTextFile: (path, contents) => (isFull ? Promise.reject(new Error('ENOSPC')) : fs.writeTextFile(path, contents)),
    });

    recorder.recordLimits(NEWER);
    await expect(recorder.flushed()).resolves.toBeUndefined();
    isFull = false;
    recorder.recordLimits(NEWER);
    await recorder.flushed();

    expect(await statusFile(fs)).toEqual({ searchLimits: NEWER });
  });
});

const stored = { [AUTH_STATUS_PATH]: { contents: STORED_TEXT } };

describe('the commands store the limits when a chunk ends (E01-REQ-10)', () => {
  it.each([
    ['an outcome', search(200, HEADERS), 0],
    ['a throw', search(400, HEADERS, '{}'), 1],
  ])('sync:batch, by %s: the outcome half stays', async (_label, answer, code) => {
    const { deps, fs } = dependenciesFor(LEAGUE, { answers: { search: answer }, seeded: stored });

    expect(await syncCommand(deps)).toBe(code);

    expect(await statusFile(fs)).toEqual({ ...OUTCOME, searchLimits: { at: NOW, rules: [IP_RULE] } });
  });

  it.each([
    ['an outcome', search(200, HEADERS), 0],
    ['a throw', search(400, HEADERS, '{}'), 1],
  ])('sync, by %s: the outcome half stays', async (_label, answer, errors) => {
    const { deps, fs, err } = sessionFor({
      seeded: stored,
      fixtures: { [`POST ${tradeSearchUrl(LEAGUE)}`]: answer },
    });

    expect(await syncSessionCommand(deps)).toBe(0);

    expect(err).toHaveLength(errors);
    expect(await statusFile(fs)).toEqual({ ...OUTCOME, searchLimits: { at: NOW, rules: [IP_RULE] } });
  });

  it.each([
    ['a deferred run', { [CRAFTING_PATHS.progress]: { contents: progressText({ notBefore: LATER }) } }],
    ['a busy run', { [LOCK_PATH]: { contents: serialiseLock({ pid: 7, startedAt: NOW }) } }],
    ['an answer with no headers', {}],
  ])('%s keeps the stored bytes, on both commands', async (_label, files) => {
    const batch = dependenciesFor(LEAGUE, { seeded: { ...stored, ...files } });
    const session = sessionFor({ seeded: { ...stored, ...files } });

    await syncCommand(batch.deps);
    await syncSessionCommand(session.deps);

    expect(await batch.fs.readTextFile(AUTH_STATUS_PATH)).toBe(STORED_TEXT);
    expect(await session.fs.readTextFile(AUTH_STATUS_PATH)).toBe(STORED_TEXT);
  });

  it('a cookie downgrade keeps the limits of the chunk before it, beside the new outcome', async () => {
    let cookieRequests = 0;
    const { deps, fs, auth } = sessionFor({
      env: { ...environmentFor(undefined), [SESSION_COOKIE_ENV_VAR]: CANARY },
      tracked: [ENTRY, SECOND],
      stopAfter: 2,
      fixtures: { [`POST ${tradeSearchUrl(LEAGUE)}`]: search(200, HEADERS) },
      http: (fake) => ({
        send: async (request) => {
          const answer = await fake.send(request);
          if (request.headers['cookie'] === undefined) {
            return answer;
          }
          cookieRequests += 1;
          return cookieRequests === 1 ? search(200, LIVE_HEADERS) : search(403, HEADERS, 'blocked');
        },
      }),
    });

    await syncSessionCommand(deps);

    expect(auth).toHaveLength(2);
    // The probe is the last search answer of the first chunk, sent after the wait for its bucket.
    expect(await statusFile(fs)).toMatchObject({
      outcome: 'expired',
      searchLimits: { at: expect.stringMatching(/^2026-09-26T12:00:0/) as unknown, rules: [IP_RULE, ACCOUNT_RULE] },
    });
  });

  it('a rule name that echoes the cookie is scrubbed before the write, on both commands', async () => {
    const echoing = {
      'x-rate-limit-policy': 'search-policy',
      'x-rate-limit-rules': CANARY,
      [`x-rate-limit-${CANARY.toLowerCase()}`]: '8:10:60',
      [`x-rate-limit-${CANARY.toLowerCase()}-state`]: '1:10:0',
    };
    const environment = { ...environmentFor(undefined), [SESSION_COOKIE_ENV_VAR]: CANARY };
    const answer = search(200, echoing);
    const batch = dependenciesFor(LEAGUE, { env: environment, answers: { search: answer } });
    const session = sessionFor({ env: environment, fixtures: { [`POST ${tradeSearchUrl(LEAGUE)}`]: answer } });

    expect(await syncCommand(batch.deps)).toBe(0);
    expect(await syncSessionCommand(session.deps)).toBe(0);

    const texts = [await batch.fs.readTextFile(AUTH_STATUS_PATH), await session.fs.readTextFile(AUTH_STATUS_PATH)];
    for (const text of texts) {
      expect(JSON.parse(text ?? '')).toMatchObject({ searchLimits: { rules: [{ name: '[redacted]' }] } });
      expect(leaksIn(text ?? '')).toEqual([]);
    }
  });
});

async function statusLines(name: string | undefined, files: Readonly<Record<string, string>>) {
  const lines: string[] = [];
  const code = await authStatusCommand({
    fs: createFakeFilesystemPort(
      Object.fromEntries(Object.entries(files).map(([path, contents]) => [path, { contents }])),
    ),
    clock: createFakeClockPort(NOW),
    env: environmentFor(name),
    stdout: (line) => {
      lines.push(line.replace('pnpm sync:auth-status: ', ''));
    },
  });
  return { code, lines };
}

describe.each(['crafting-bases', 'rare-jewels'])('sync:auth-status under %s (E01-REQ-10)', (name) => {
  it('prints the profile, the later hold-off of both files and the stored limits', async () => {
    const { code, lines } = await statusLines(name, {
      [CRAFTING_PATHS.progress]: progressText({ authHoldOffUntil: LATER }),
      [RARE_PATHS.progress]: progressText({ authHoldOffUntil: '2026-09-26T12:30:00.000Z' }),
      [AUTH_STATUS_PATH]: JSON.stringify({ searchLimits: { at: NOW, rules: [IP_RULE, ACCOUNT_RULE] } }),
    });

    expect(code).toBe(0);
    expect(lines).toEqual([
      'cookie: absent',
      `hold-off: until ${LATER} (written 2026-09-25T13:00:00.000Z), active`,
      'last outcome: none recorded',
      `profile: ${name}`,
      `search limits: Ip 8 per 10 s, 15 per 60 s; Account 3 per 5 s (at ${NOW})`,
    ]);
  });

  it.each([
    ['no status file', {}],
    ['limits of another shape', { [AUTH_STATUS_PATH]: JSON.stringify({ searchLimits: { at: NOW, rules: [{ name: 'Ip' }] } }) }],
  ])('%s prints none recorded', async (_label, files) => {
    const { code, lines } = await statusLines(name, files);

    expect(code).toBe(0);
    expect(lines.slice(1)).toEqual([
      'hold-off: none',
      'last outcome: none recorded',
      `profile: ${name}`,
      'search limits: none recorded',
    ]);
  });

  it.each([
    [CRAFTING_PATHS.progress, RARE_PATHS.progress],
    [RARE_PATHS.progress, CRAFTING_PATHS.progress],
  ])('an invalid %s is named, alone and beside a live hold-off in %s', async (invalid, valid) => {
    const alone = await statusLines(name, { [invalid]: progressText({ authHoldOffUntil: 'soon' }) });
    const beside = await statusLines(name, {
      [invalid]: '{not json',
      [valid]: progressText({ authHoldOffUntil: LATER }),
    });

    expect([alone.code, beside.code]).toEqual([0, 0]);
    expect(alone.lines[1]).toBe(`hold-off: unreadable ${invalid}`);
    expect(beside.lines[1]).toBe(
      `hold-off: until ${LATER} (written 2026-09-25T13:00:00.000Z), active; unreadable ${invalid}`,
    );
  });
});
