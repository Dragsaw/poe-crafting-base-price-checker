import { expect, it } from 'vitest';

import { NO_FAULT } from '../../../test-support/faulty-disk.ts';
import { challengeRecordOf } from '../../../trade/auth-settle.ts';
import { DATASET_PATH, PROGRESS_PATH, REPORT_PATH } from '../../run-chunk.ts';
import { createUnsavedPause, decidingHoldOff } from '../pause-store.ts';
import { NOW, progressOf } from '../test-support.ts';
import { endOf, failingFirst, HELD_OFF_UNTIL, holder, PAUSED_UNTIL, plusHours, processOn, STARTED, yieldAtOnce } from './test-support.ts';

// The mark of a first Cloudflare challenge (AD-30): the instant of its write, without milliseconds.

const RECORD = challengeRecordOf(NOW);

function remembering(authHoldOffUntil: string) {
  const unsavedPause = createUnsavedPause();
  unsavedPause.times = { authHoldOffUntil };
  return unsavedPause;
}

it('is saved with the pause, before the dataset', async () => {
  const { auth, pending } = holder('mark');
  const { fs, tried, chunk } = processOn(STARTED, NO_FAULT, { auth });
  await chunk(yieldAtOnce).done;
  expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, REPORT_PATH]);
  expect(await progressOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL, authHoldOffUntil: RECORD });
  expect(pending()).toBeUndefined();
});

it('stays in memory after a failed run, and the next deferred run saves it', async () => {
  const { auth, pending } = holder('mark');
  const unsavedPause = createUnsavedPause();
  let isFull = true;
  const { fs, clock, chunk } = processOn(STARTED, { isFailing: () => isFull }, { auth, unsavedPause });
  await endOf(chunk(yieldAtOnce).done);
  expect(unsavedPause.times).toEqual({ notBefore: PAUSED_UNTIL, authHoldOffUntil: RECORD });
  expect(pending()).toBe('mark');

  isFull = false;
  clock.set(plusHours(0.5));
  expect(await chunk().done).toMatchObject({ kind: 'deferred' });
  expect(await progressOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL, authHoldOffUntil: RECORD });
  expect(pending()).toBeUndefined();
});

it('keeps its first instant when a later run saves it', async () => {
  const { auth } = holder('mark');
  const { fs, chunk } = processOn(STARTED, NO_FAULT, { auth, unsavedPause: remembering(challengeRecordOf(plusHours(-7))) });
  await chunk(yieldAtOnce).done;
  expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: challengeRecordOf(plusHours(-7)) });
});

it('a new challenge replaces a remembered mark that is 24 h old', async () => {
  const { auth } = holder('mark');
  const { fs, chunk } = processOn(STARTED, NO_FAULT, { auth, unsavedPause: remembering(challengeRecordOf(plusHours(-24))) });
  await chunk(yieldAtOnce).done;
  expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: RECORD });
});

it('a second challenge replaces a remembered mark with a full hold-off', async () => {
  const { auth } = holder('write');
  const { fs, chunk } = processOn(STARTED, NO_FAULT, { auth, unsavedPause: remembering(challengeRecordOf(plusHours(-7))) });
  await chunk(yieldAtOnce).done;
  expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
});

it('a deferred run that saves the pause drops the old mark of progress when a live login ended it', async () => {
  const { auth, pending } = holder('clear');
  const unsavedPause = createUnsavedPause();
  unsavedPause.times = { notBefore: PAUSED_UNTIL };
  const contents = JSON.stringify({ schemaVersion: '1.2.0', completed: [], authHoldOffUntil: challengeRecordOf(plusHours(-7)) });
  const { fs, chunk } = processOn({ ...STARTED, [PROGRESS_PATH]: { contents } }, NO_FAULT, { auth, unsavedPause });

  expect(await chunk().done).toMatchObject({ kind: 'deferred' });

  expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [], notBefore: PAUSED_UNTIL });
  expect(pending()).toBeUndefined();
});

it('a deferred run that saves only a pause keeps a pending hold-off for a later write', async () => {
  const { auth, pending } = holder('write');
  const unsavedPause = createUnsavedPause();
  unsavedPause.times = { notBefore: PAUSED_UNTIL };
  await processOn(STARTED, NO_FAULT, { auth, unsavedPause }).chunk().done;
  expect(unsavedPause.times).toEqual({});
  expect(pending()).toBe('write');
});

it('a live login ends a remembered mark, also when no write succeeds', async () => {
  const unsavedPause = remembering(challengeRecordOf(plusHours(-7)));
  const { chunk } = processOn(STARTED, failingFirst(9), { auth: holder('clear').auth, unsavedPause });
  await endOf(chunk(yieldAtOnce).done);
  expect(unsavedPause.times).toEqual({ notBefore: PAUSED_UNTIL });
});

it.each([
  ['a challenge does not take the end of a remembered hold-off for its record', 'mark', plusHours(-7), RECORD],
  ['a refusal does not take a record that is later than the clock for its hold-off', 'write', challengeRecordOf(plusHours(7)), HELD_OFF_UNTIL],
] as const)('%s', async (_label, action, remembered, saved) => {
  const { fs, chunk } = processOn(STARTED, NO_FAULT, { auth: holder(action).auth, unsavedPause: remembering(remembered) });
  await chunk(yieldAtOnce).done;
  expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: saved });
});

const AHEAD = challengeRecordOf(plusHours(40));

it.each([
  ['an active hold-off, and a record later than it', HELD_OFF_UNTIL, AHEAD, HELD_OFF_UNTIL],
  ['two active hold-offs: the later one', plusHours(3), HELD_OFF_UNTIL, HELD_OFF_UNTIL],
  ['an ended hold-off, and a later record', plusHours(-7), RECORD, RECORD],
  ['an ended hold-off, and an older record', plusHours(-1), challengeRecordOf(plusHours(-7)), plusHours(-1)],
  ['a hold-off that ends now, and a record', NOW, AHEAD, AHEAD],
  ['only a record', undefined, AHEAD, AHEAD],
] as const)('what decides: %s', (_label, first, second, expected) => {
  expect(decidingHoldOff(first, second, NOW)).toBe(expected);
  expect(decidingHoldOff(second, first, NOW)).toBe(expected);
});

const aheadOnDisk = {
  ...STARTED,
  [PROGRESS_PATH]: { contents: JSON.stringify({ schemaVersion: '1.2.0', completed: [], authHoldOffUntil: AHEAD }) },
};

it.each([
  ['a run that yields', yieldAtOnce, undefined],
  ['a deferred run', undefined, PAUSED_UNTIL],
] as const)('%s saves a remembered hold-off over a record later than the clock', async (_label, step, notBefore) => {
  const unsavedPause = createUnsavedPause();
  unsavedPause.times = { authHoldOffUntil: HELD_OFF_UNTIL, ...(notBefore !== undefined && { notBefore }) };
  const { fs, chunk } = processOn(aheadOnDisk, NO_FAULT, { unsavedPause });
  await chunk(step).done;
  expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
});
