import { describe, expect, it } from 'vitest';

import { CrossFileGateError } from '../chunk/cross-file-gate.ts';
import { STALE_LOCK_AFTER_MS } from '../chunk/lock.ts';
import type { ChunkOutcome } from '../chunk/run-chunk.ts';
import { DATASET_PATH } from '../chunk/run-chunk.ts';
import { LeagueMismatchError, LeagueRequestRejectedError } from '../league/league-gate.ts';
import { DataFileError } from '../load-data-file.ts';
import { MalformedRequestError, UnexpectedTradeResponseError } from '../pricing/price-entry.ts';
import { zeroRequests } from '../request-counter.ts';
import {
  backoffMs,
  COLD_EVEN_INTERVAL_MS,
  INITIAL_SESSION_STATE,
  nextState,
  nextWait,
  parseArguments,
} from '../sync.ts';
import type { ChunkContext, ChunkResult, SessionState } from '../sync.ts';
import { LEAGUE, NOW } from './test-support.ts';

describe('parseArguments', () => {
  it('defaults the pinned maximum age to 4 hours', () => {
    expect(parseArguments([])).toEqual({ ok: true, options: { pinnedMaxAgeMs: 4 * 3_600_000 } });
  });

  it('reads --pinned-max-age in hours and skips a literal --', () => {
    expect(parseArguments(['--', '--pinned-max-age', '2'])).toEqual({
      ok: true,
      options: { pinnedMaxAgeMs: 2 * 3_600_000 },
    });
  });

  it.each([[['--pinned-max-age']], [['--pinned-max-age', '0']], [['--pinned-max-age', 'x']], [['--nope']]])(
    'refuses %j',
    (argv) => {
      expect(parseArguments(argv)).toMatchObject({ ok: false });
    },
  );
});

const outcome = (value: ChunkOutcome): ChunkResult => ({ kind: 'outcome', outcome: value });

const failure = (error: unknown): ChunkResult => ({ kind: 'error', error });

const refusedEntry = [
  new MalformedRequestError('k', 'search', 400, undefined as never),
  new UnexpectedTradeResponseError('k', 'search', 'bad'),
];

describe('nextWait: the session matrix', () => {
  const COLD: ChunkContext = { now: NOW, evenIntervalMs: COLD_EVEN_INTERVAL_MS };
  const base = { completed: [], entries: [], records: [] };
  const at = (ms: number): string => new Date(Date.parse(NOW) + ms).toISOString();

  it('5xx or timeout whose headers ask for no wait: 36 s at least (AD-7)', () => {
    expect(nextWait(outcome({ ...base, kind: 'yielded' }), INITIAL_SESSION_STATE, { ...COLD, evenIntervalMs: 1 })).toEqual({
      kind: 'until',
      until: at(36_000),
      reason: 'no answer',
    });
  });

  it('no answer on a cold lane: 36 s, then 72 s, then back to 36 s after an answer', () => {
    const noAnswer = outcome({ ...base, kind: 'yielded', newPass: false });
    const first = nextWait(noAnswer, INITIAL_SESSION_STATE, COLD);
    expect(first).toEqual({ kind: 'until', until: at(36_000), reason: 'no answer' });

    const once = nextState(INITIAL_SESSION_STATE, noAnswer, COLD, { signature: 's', before: zeroRequests() });
    expect(nextWait(noAnswer, once, COLD)).toMatchObject({ until: at(72_000) });

    const twice = nextState(once, noAnswer, COLD, { signature: 's', before: zeroRequests() });
    const read = nextState(twice, outcome({ ...base, kind: 'bounded', bound: 'entries', newPass: false }), COLD, { signature: 's', before: zeroRequests() });
    expect(read.backoffCount).toBe(0);
    expect(nextWait(noAnswer, read, COLD)).toMatchObject({ until: at(36_000) });
  });

  it('session-expired: the wait is named after the lost login, not after a 429', () => {
    const expired = outcome({ ...base, kind: 'yielded', newPass: false, sessionExpired: true });

    expect(nextWait(expired, INITIAL_SESSION_STATE, { ...COLD, notBefore: at(5000) })).toEqual({
      kind: 'until',
      until: at(5000),
      reason: 'a failed login',
    });
  });

  it('session-expired with no saved pause: backoff(1) whatever the backoff count', () => {
    const expired = outcome({ ...base, kind: 'yielded', newPass: false, sessionExpired: true });
    const deep: SessionState = { ...INITIAL_SESSION_STATE, backoffCount: 3 };
    const wait = { kind: 'until', until: at(36_000), reason: 'a failed login' };

    expect(nextWait(expired, deep, COLD)).toEqual(wait);
    expect(nextState(deep, expired, COLD, { signature: 's', before: zeroRequests() }).backoffCount).toBe(1);
  });

  it('caps the backoff at the 6 h stale threshold', () => {
    expect(backoffMs(COLD_EVEN_INTERVAL_MS, 30)).toBe(STALE_LOCK_AFTER_MS);
  });

  it('other throw: until an input change, or at most the backoff', () => {
    const error = Object.assign(new Error('EBUSY'), { code: 'EBUSY' });
    expect(nextWait(failure(error), INITIAL_SESSION_STATE, { ...COLD, evenIntervalMs: 1 })).toEqual({
      kind: 'input-change',
      reason: 'an unexpected failure',
      until: at(36_000),
    });
  });

  it('429: until the notBefore the chunk wrote', () => {
    expect(
      nextWait(outcome({ ...base, kind: 'yielded' }), INITIAL_SESSION_STATE, { ...COLD, notBefore: at(60_000) }),
    ).toEqual({ kind: 'until', until: at(60_000), reason: 'a 429' });
  });

  it('penalty: a deferred chunk waits until its notBefore', () => {
    expect(nextWait(outcome({ ...base, kind: 'deferred', notBefore: at(5000) }), INITIAL_SESSION_STATE, COLD)).toEqual({
      kind: 'until',
      until: at(5000),
      reason: 'a trade penalty',
    });
  });

  it('gate 4xx: until the abort notBefore', () => {
    expect(
      nextWait(failure(new LeagueRequestRejectedError(404)), INITIAL_SESSION_STATE, {
        ...COLD,
        notBefore: at(STALE_LOCK_AFTER_MS),
      }),
    ).toMatchObject({ kind: 'until', until: at(STALE_LOCK_AFTER_MS) });
  });

  it('safety stop: until the abort notBefore, whatever the last answer was', () => {
    for (const error of refusedEntry) {
      expect(nextWait(failure(error), INITIAL_SESSION_STATE, { ...COLD, notBefore: at(STALE_LOCK_AFTER_MS) })).toEqual({
        kind: 'until',
        until: at(STALE_LOCK_AFTER_MS),
        reason: 'a rejected request',
      });
    }
  });

  it('refusal or league mismatch: until an input file changes, with no time bound', () => {
    for (const error of [
      new DataFileError('data/config.json', 'absent', 'the file is absent'),
      new LeagueMismatchError('X', []),
      new CrossFileGateError([]),
    ]) {
      expect(nextWait(failure(error), INITIAL_SESSION_STATE, COLD)).toEqual({
        kind: 'input-change',
        reason: 'a refused input or a league mismatch',
      });
    }
  });

  it('a refused sync-owned file is not watched, so it takes the other-throw backoff', () => {
    const error = new DataFileError(DATASET_PATH, 'invalid', 'invalid: entries');
    expect(nextWait(failure(error), INITIAL_SESSION_STATE, COLD)).toEqual({
      kind: 'input-change',
      reason: 'an unexpected failure',
      until: at(36_000),
    });
  });

  it('a throw keeps the confirmed league, except a league mismatch', () => {
    const confirmed: SessionState = { ...INITIAL_SESSION_STATE, confirmedLeague: LEAGUE, confirmedSignature: 's' };
    const iteration = { signature: 's', before: zeroRequests() };
    const transient = nextState(confirmed, failure(new Error('EBUSY')), COLD, iteration);
    expect(transient).toEqual({ ...confirmed, backoffCount: 1 });
    const mismatch = nextState(confirmed, failure(new LeagueMismatchError('X', [])), COLD, iteration);
    expect(mismatch.confirmedLeague).toBeUndefined();
    expect(mismatch.backoffCount).toBe(0);
  });

  it('a refused or unreadable entry with no stop: the even interval, 36 s at least, and the backoff count ends', () => {
    const deep: SessionState = { ...INITIAL_SESSION_STATE, backoffCount: 3 };
    for (const error of refusedEntry) {
      const wait = (evenIntervalMs: number) => nextWait(failure(error), deep, { ...COLD, evenIntervalMs });
      expect(wait(1)).toEqual({ kind: 'until', until: at(36_000), reason: 'one entry failed' });
      expect(wait(90_000)).toMatchObject({ until: at(90_000) });
      expect(nextState(deep, failure(error), COLD, { signature: 's', before: zeroRequests() }).backoffCount).toBe(0);
    }
  });

  it('a throw that begins a pass moves the start of the pass, and any other keeps it', () => {
    const [start, before] = [zeroRequests(), { ...zeroRequests(), 'tracked-list': 9 }];
    const state: SessionState = { ...INITIAL_SESSION_STATE, passStart: start };
    const error = new Error('EBUSY');
    const startAfter = (from: SessionState, isNewPass?: boolean) =>
      nextState(from, { kind: 'error', error, ...(isNewPass !== undefined && { newPass: isNewPass }) }, COLD, { signature: 's', before }).passStart;

    expect(startAfter(state, true)).toBe(before);
    expect(startAfter(state, false)).toBe(start);
    expect(startAfter(state)).toBe(start);
    expect(startAfter(INITIAL_SESSION_STATE, false)).toBe(before);
  });

  it('nothing due: until an input change, or at most the unresolvable retry interval', () => {
    expect(nextWait(outcome({ ...base, kind: 'completed' }), INITIAL_SESSION_STATE, COLD)).toEqual({
      kind: 'input-change',
      reason: 'nothing due',
      until: at(24 * 3_600_000),
    });
  });

  it('an entry completed or bounded: continue', () => {
    expect(nextWait(outcome({ ...base, completed: ['k'], kind: 'completed' }), INITIAL_SESSION_STATE, COLD)).toEqual({ kind: 'none' });
    expect(nextWait(outcome({ ...base, kind: 'bounded', bound: 'entries' }), INITIAL_SESSION_STATE, COLD)).toEqual({ kind: 'none' });
  });

  it('lock held: poll the lock file', () => {
    expect(nextWait(outcome({ ...base, kind: 'busy' }), INITIAL_SESSION_STATE, COLD)).toMatchObject({ kind: 'lock' });
    expect(nextWait(outcome({ ...base, kind: 'dispossessed' }), INITIAL_SESSION_STATE, COLD)).toMatchObject({ kind: 'lock' });
  });
});
