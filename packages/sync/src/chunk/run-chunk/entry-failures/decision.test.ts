import { describe, expect, it } from 'vitest';

import {
  countsAfterAnswer,
  createEntryFailures,
  decideFailure,
  isControlDue,
  UNUSABLE_ANSWERS_BEFORE_STOP,
} from '../entry-failures.ts';
import type { FailedAttempt, FailureCounts } from '../entry-failures.ts';

const NONE = createEntryFailures().counts;
const unusable = (key: string, row: FailedAttempt['row'] = 'rotation'): FailedAttempt => ({ key, kind: 'unusable', row });
const unanswered = (key: string, row: FailedAttempt['row'] = 'rotation'): FailedAttempt => ({ key, kind: 'unanswered', row });
function after(attempts: readonly FailedAttempt[]): FailureCounts {
  let counts = NONE;
  for (const attempt of attempts) {
    ({ counts } = decideFailure(counts, attempt));
  }
  return counts;
}

describe('decideFailure (AD-9)', () => {
  it('a refused entry is done at once, and an unanswered one at its second failure', () => {
    expect(decideFailure(NONE, unusable('a'))).toMatchObject({ isDone: true, isStop: false, reopened: [] });
    expect(decideFailure(NONE, unanswered('a')).isDone).toBe(false);
    const second = decideFailure(after([unanswered('a')]), unanswered('a'));
    expect(second.isDone).toBe(true);
    // The next pass gives it two attempts again.
    expect(decideFailure(second.counts, unanswered('a')).isDone).toBe(false);
  });

  it('a pinned entry is never done, and its refusals count', () => {
    const counts = after([unanswered('p', 'pinned')]);
    expect(decideFailure(counts, unanswered('p', 'pinned')).isDone).toBe(false);
    expect(decideFailure(counts, unusable('p', 'pinned'))).toMatchObject({ isDone: false, counts: { unusableAnswers: 1 } });
  });

  it('a control is due after two different entries, and not after one that fails twice', () => {
    expect(isControlDue(after([unanswered('a'), unanswered('a')]))).toBe(false);
    expect(isControlDue(after([unanswered('a'), unusable('b')]))).toBe(true);
  });

  it('an answer ends the series and keeps the other counts', () => {
    const counts = countsAfterAnswer(after([unanswered('a'), unusable('b'), unanswered('c')]), 'c', 'rotation');
    expect(counts).toEqual({ series: new Set(), failedOnce: new Set(['a']), unusableAnswers: 1, heldBack: new Set() });
  });

  it('a refused control opens the series and itself, and stops', () => {
    const decision = decideFailure(after([unusable('a'), unanswered('b')]), unusable('c', 'control'));
    expect(decision).toEqual({
      isDone: false,
      isStop: true,
      reopened: ['a', 'b', 'c'],
      counts: { series: new Set(), failedOnce: new Set(), unusableAnswers: 0, heldBack: new Set() },
    });
  });

  it('an unanswered control opens the series and keeps it, so the next attempt is a control too', () => {
    const first = decideFailure(after([unusable('a'), unanswered('b')]), unanswered('c', 'control'));
    expect(first).toMatchObject({ isDone: false, isStop: false, reopened: ['a', 'b', 'c'] });
    expect(isControlDue(first.counts)).toBe(true);
    expect(first.counts.failedOnce).toEqual(new Set());
    expect(decideFailure(first.counts, unusable('d', 'control'))).toMatchObject({ isStop: true, reopened: ['a', 'b', 'c', 'd'] });
  });

  it('with no control, the next refusal stops and nothing is open again', () => {
    const counts = after([unusable('a'), unanswered('b')]);
    expect(decideFailure(counts, unusable('c'))).toMatchObject({ isDone: true, isStop: true, reopened: [] });
    expect(decideFailure(counts, unanswered('c'))).toMatchObject({ isDone: false, isStop: false, reopened: [] });
  });

  it('the tenth unusable answer stops, with good answers between them, and both counts start again', () => {
    let counts = NONE;
    for (let index = 1; index < UNUSABLE_ANSWERS_BEFORE_STOP; index += 1) {
      const decision = decideFailure(counts, unusable(`bad ${String(index)}`));
      expect(decision.isStop).toBe(false);
      counts = countsAfterAnswer(decision.counts, 'good', 'rotation');
    }
    const tenth = decideFailure(counts, unusable('bad 10'));
    expect(tenth).toMatchObject({ isDone: true, isStop: true, reopened: [] });
    expect(tenth.counts).toMatchObject({ series: new Set(), unusableAnswers: 0 });
  });
});
