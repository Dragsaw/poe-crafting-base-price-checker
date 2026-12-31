import type { HttpPort, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { PROGRESS_PATH } from '../chunk/run-chunk.ts';
import { syncSessionCommand } from '../sync.ts';
import { faultyDisk, NO_FAULT } from '../test-support/faulty-disk.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { USER_AGENT_ENV_VAR } from '../trade/user-agent.ts';
import { challengeRecordOf } from '../trade/auth-settle.ts';
import { CONTACT, ENTRY, lines, NO_RESULTS, NOW, SECOND, sessionFor } from './test-support.ts';

const COOKIE_ENV = { [USER_AGENT_ENV_VAR]: CONTACT, [SESSION_COOKIE_ENV_VAR]: 'c'.repeat(32) };
const PAUSE_END = '2026-09-26T18:00:00.000Z';
const HELD_OFF_UNTIL = '2026-09-27T12:00:00.000Z';
const CHALLENGE: HttpResponse = { status: 403, headers: { 'cf-mitigated': 'challenge' }, body: '' };
const REFUSAL: HttpResponse = { status: 401, headers: {}, body: '' };

interface Options {
  readonly answer: HttpResponse;
  readonly stopAfter: number;
  readonly progress?: string;
  readonly isFailing?: (path: string, isStopped: boolean) => boolean;
}

/** A session in which each cookie search gets `answer`, on a disk that fails as `isFailing` says. */
async function runSession({ answer, stopAfter, progress, isFailing }: Options) {
  const built = sessionFor({
    env: COOKIE_ENV,
    tracked: [ENTRY, SECOND],
    stopAfter,
    ...(progress !== undefined && { seeded: { [PROGRESS_PATH]: { contents: progress } } }),
  });
  const searches: { readonly at: string; readonly hasCookie: boolean }[] = [];
  const http: HttpPort = {
    send(request) {
      if (request.method !== 'POST') {
        return built.http.send(request);
      }
      const hasCookie = request.headers['cookie'] !== undefined;
      searches.push({ at: built.clock.now(), hasCookie });
      return Promise.resolve(hasCookie ? answer : { status: 200, headers: {}, body: NO_RESULTS });
    },
  };
  const { fs, failed } = faultyDisk(built.fs, built.clock, isFailing === undefined ? NO_FAULT : {
    isFailing: (_write, path) => isFailing(path, built.controller.signal.aborted),
  });
  expect(await syncSessionCommand({ ...built.deps, fs, http })).toBe(0);
  return {
    searches,
    failed,
    out: lines(built.out),
    auth: lines(built.auth),
    progress: (await built.fs.readTextFile(PROGRESS_PATH)) ?? '',
  };
}

function failsOnce(target: string): (path: string) => boolean {
  let isDone = false;
  return (path) => {
    const isFailing = !isDone && path === target;
    isDone ||= isFailing;
    return isFailing;
  };
}

const isProgress = (path: string): boolean => path === PROGRESS_PATH;
const isAny = (): boolean => true;

const CASES = [
  { name: 'a first challenge', answer: CHALLENGE, nextHasCookie: true, authHoldOffUntil: challengeRecordOf(NOW) },
  { name: 'a refused login', answer: REFUSAL, nextHasCookie: false, authHoldOffUntil: HELD_OFF_UNTIL },
];

describe.each(CASES)('$name and a disk that fails (AD-8, AD-30)', ({ answer, nextHasCookie, authHoldOffUntil }) => {
  it.each([
    ['one progress write fails', () => failsOnce(PROGRESS_PATH), 1],
    ['progress can never be written', () => isProgress, 2],
    ['nothing can be written', () => isAny, 2],
  ])('%s: no search goes out in the 6 h', async (_label, fault, minimumFailed) => {
    const { searches, failed } = await runSession({ answer, stopAfter: 3, isFailing: fault() });

    expect(failed.length).toBeGreaterThanOrEqual(minimumFailed);
    expect(searches[0]).toEqual({ at: NOW, hasCookie: true });
    expect(searches[1]?.hasCookie).toBe(nextHasCookie);
    expect(Date.parse(searches[1]?.at ?? '')).toBeGreaterThanOrEqual(Date.parse(PAUSE_END));
  });

  it('the disk is full until the stop: the stop saves both times, and a new process sends nothing', async () => {
    const first = await runSession({ answer, stopAfter: 1, isFailing: (_path, isStopped) => !isStopped });

    expect(first.searches).toHaveLength(1);
    expect(JSON.parse(first.progress)).toMatchObject({ completed: [], notBefore: PAUSE_END, authHoldOffUntil });
    const next = await runSession({ answer, stopAfter: 1, progress: first.progress });
    expect(next.searches).toEqual([]);
    expect(next.out).toContain(`pnpm sync: deferred until ${PAUSE_END}, 0 completed`);
  });
});

it('a first challenge that only the stop saved: the next one is a refusal', async () => {
  const first = await runSession({ answer: CHALLENGE, stopAfter: 1, isFailing: (_path, isStopped) => !isStopped });

  const next = await runSession({ answer: CHALLENGE, stopAfter: 2, progress: first.progress });

  expect(next.searches).toEqual([{ at: expect.any(String) as string, hasCookie: true }]);
  expect(next.auth).toEqual([expect.stringContaining('unauthenticated (probe-rejected)')]);
});

it('two challenges on a disk that always fails: the second one is a refusal', async () => {
  const { searches, auth } = await runSession({ answer: CHALLENGE, stopAfter: 5, isFailing: isAny });

  expect(searches.map(({ hasCookie }) => hasCookie).slice(0, 2)).toEqual([true, true]);
  expect(searches.slice(2).every(({ hasCookie }) => !hasCookie)).toBe(true);
  expect(auth).toEqual([expect.stringContaining('unauthenticated (probe-rejected)')]);
});
