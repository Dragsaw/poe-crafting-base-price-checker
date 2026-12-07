import { describe, expect, it } from 'vitest';

import { FakeClock } from '../test-support/fake-clock.ts';
import { fakeTapLogStore } from '../test-support/fake-ports.ts';
import { localDataAt, PUBLISHED_AT } from '../test-support/local-data-fixtures.ts';
import type { FetchOutcome, LocalDataHolder, LocalDataRefreshReport, LocalDataStartReport } from './local-data-holder.ts';
import { createLocalDataCheck, createLocalDataRefresher, type LocalDataCheck } from './local-data-refresher.ts';
import { RefreshRecordSchema, type RefreshTrigger } from './refresh-record.ts';

const MINUTE = 60 * 1000;
const START = 1000;

const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });

/** Moves the clock a minute at a time and lets each check settle, as the real timers would. */
async function runFor(clock: FakeClock, minutes: number): Promise<void> {
  for (let minute = 0; minute < minutes; minute += 1) {
    clock.advance(MINUTE);
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose: each minute's checks settle before the next
    await settle();
  }
}

interface Call {
  readonly trigger: RefreshTrigger;
  /** Minutes since the start. */
  readonly minute: number;
}

/** A check that answers `answer` per call, in order (the last repeats), and records each call. */
function scriptedCheck(clock: FakeClock, ...answers: readonly (FetchOutcome['kind'] | Error | 'pending')[]) {
  const calls: Call[] = [];
  const check: LocalDataCheck = (trigger) => {
    const answer = answers[Math.min(calls.length, answers.length - 1)] ?? 'unchanged';
    calls.push({ trigger, minute: (clock.now() - START) / MINUTE });
    if (answer === 'pending') {
      return new Promise(() => {});
    }
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  };
  return { check, calls };
}

async function started(...answers: Parameters<typeof scriptedCheck> extends [FakeClock, ...infer A] ? A : never) {
  const clock = new FakeClock(START);
  const { check, calls } = scriptedCheck(clock, ...answers);
  const refresher = createLocalDataRefresher(clock, check);
  refresher.start();
  await settle();
  return { clock, calls, refresher };
}

describe('the hourly timer (E04-REQ-01, INV-16)', () => {
  it('runs the start check, then one check each hour', async () => {
    const { clock, calls } = await started('unchanged');
    await runFor(clock, 180);
    expect(calls).toEqual([
      { trigger: 'start', minute: 0 },
      { trigger: 'tick', minute: 60 },
      { trigger: 'tick', minute: 120 },
      { trigger: 'tick', minute: 180 },
    ]);
  });

  it('keeps ticking after a check throws', async () => {
    const { clock, calls } = await started('swapped', new Error('boom'), 'unchanged');
    await runFor(clock, 120);
    expect(calls.filter((call) => call.trigger !== 'retry')).toEqual([
      { trigger: 'start', minute: 0 },
      { trigger: 'tick', minute: 60 },
      { trigger: 'tick', minute: 120 },
    ]);
  });

  it('never starts a check while one is in flight', async () => {
    const { clock, calls } = await started('pending');
    await runFor(clock, 180);
    expect(calls).toEqual([{ trigger: 'start', minute: 0 }]);
  });

  it('stops on stop', async () => {
    const { clock, calls, refresher } = await started('kept');
    refresher.stop();
    await runFor(clock, 180);
    expect(calls).toEqual([{ trigger: 'start', minute: 0 }]);
  });
});

describe('the backoff (E04-REQ-02)', () => {
  it('retries after 1, 2, 4, 8 and 16 min, never at or past the next tick, and the tick resets the delay', async () => {
    const { clock, calls } = await started('kept');
    await runFor(clock, 120);
    expect(calls.map((call) => call.minute)).toEqual([0, 1, 3, 7, 15, 31, 60, 61, 63, 67, 75, 91, 120]);
    expect(calls.map((call) => call.trigger)).toEqual(['start', ...Array.from({ length: 5 }, () => 'retry'), 'tick', ...Array.from({ length: 5 }, () => 'retry'), 'tick']);
  });

  it('stops retrying once a check succeeds, and a later failure starts again at 1 min', async () => {
    const { clock, calls } = await started('kept', 'kept', 'unchanged', 'kept');
    await runFor(clock, 64);
    expect(calls).toEqual([
      { trigger: 'start', minute: 0 },
      { trigger: 'retry', minute: 1 },
      { trigger: 'retry', minute: 3 },
      { trigger: 'tick', minute: 60 },
      { trigger: 'retry', minute: 61 },
      { trigger: 'retry', minute: 63 },
    ]);
  });
});

const VERSION = PUBLISHED_AT;
const FETCHED_AT = localDataAt().fetchedAt;

function fakeHolder(refreshes: readonly LocalDataRefreshReport[]): LocalDataHolder<unknown> & { readonly starts: () => number; readonly refreshes: () => number } {
  let startCount = 0;
  let refreshCount = 0;
  const current = localDataAt();
  return {
    starts: () => startCount,
    refreshes: () => refreshCount,
    current: () => current,
    start(): Promise<LocalDataStartReport> {
      startCount += 1;
      return Promise.resolve({ persisted: VERSION, fetched: { kind: 'unchanged', version: VERSION }, artifacts: { 'dataset.json': 304 } });
    },
    refresh() {
      const report = refreshes[Math.min(refreshCount, refreshes.length - 1)];
      refreshCount += 1;
      return report === undefined ? Promise.reject(new Error('no report')) : Promise.resolve(report);
    },
  };
}

describe('one line per check in local-data.jsonl (E04-REQ-07)', () => {
  it('runs the start check through `start`, the others through `refresh`, and logs each', async () => {
    const holder = fakeHolder([{ fetched: { kind: 'kept', reason: 'dataset.json did not arrive' }, artifacts: { 'dataset.json': 'failed' } }]);
    const log = fakeTapLogStore();
    const check = createLocalDataCheck({ holder, clock: new FakeClock(), log });
    expect(await check('start')).toBe('unchanged');
    expect(await check('retry')).toBe('kept');
    await settle();
    expect(holder.starts()).toBe(1);
    expect(log.lines.map((line) => RefreshRecordSchema.parse(JSON.parse(line)))).toEqual([
      { at: '2026-12-06T12:00:00.000Z', trigger: 'start', outcome: 'unchanged', version: VERSION, fetchedAt: FETCHED_AT, artifacts: { 'dataset.json': 304 } },
      {
        at: '2026-12-06T12:00:00.000Z',
        trigger: 'retry',
        outcome: 'kept',
        version: VERSION,
        fetchedAt: FETCHED_AT,
        artifacts: { 'dataset.json': 'failed' },
        reason: 'dataset.json did not arrive',
      },
    ]);
  });

  it('keeps the timer going when the log write fails', async () => {
    const holder = fakeHolder([{ fetched: { kind: 'unchanged', version: VERSION }, artifacts: {} }]);
    const clock = new FakeClock(START);
    const refresher = createLocalDataRefresher(clock, createLocalDataCheck({ holder, clock, log: fakeTapLogStore(new Error('disk full')) }));
    refresher.start();
    await settle();
    await runFor(clock, 120);
    expect(holder.refreshes()).toBe(2);
    refresher.stop();
  });
});
