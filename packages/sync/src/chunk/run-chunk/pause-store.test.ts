import { compareCanonicalKeys } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { filesOf, NO_FAULT, REMAINS } from '../../test-support/faulty-disk.ts';
import { DATASET_PATH, PROGRESS_PATH, REPORT_PATH } from '../run-chunk.ts';
import { createUnsavedPause } from './pause-store.ts';
import {
  completeThenYield,
  failingFirst,
  failingOn,
  HELD_OFF_UNTIL,
  holder,
  PAUSED_UNTIL,
  plusHours,
  pricedInDataset,
  processOn,
  STARTED,
  yieldAtOnce,
} from './pause-store/test-support.ts';
import { A, B, C, key, progressOf, reportOf } from './test-support.ts';

const progressText = (fields: Record<string, unknown>): string => JSON.stringify({ schemaVersion: '1.2.0', completed: [], ...fields });

describe('the write order', () => {
  it('P1: a 429 with no completion writes progress once, before the dataset', async () => {
    const { fs, tried, chunk } = processOn(STARTED);
    const outcome = await chunk(yieldAtOnce).done;
    expect(outcome.kind).toBe('yielded');
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, REPORT_PATH]);
    expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL });
  });

  it('P2: a 429 after a completion names it only after the dataset', async () => {
    const { fs, tried, states, logs, chunk } = processOn(STARTED);
    await chunk(completeThenYield).done;
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
    expect(JSON.parse(states[1]?.[PROGRESS_PATH]?.contents ?? '')).toMatchObject({ completed: [key(C)], notBefore: PAUSED_UNTIL });
    expect(await progressOf(fs)).toMatchObject({ completed: [key(A), key(C)], notBefore: PAUSED_UNTIL });
    expect(logs).toEqual([]);
  });

  it.each([undefined, 'clear'] as const)('P3: no pause, hold-off action %s: the order of before', async (action) => {
    const { auth, pending } = holder(action);
    const { tried, chunk } = processOn(STARTED, NO_FAULT, { auth });
    await chunk().done;
    expect(tried).toEqual([DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
    expect(pending()).toBeUndefined();
  });

  it('a hold-off alone is a pause: both progress writes carry one instant', async () => {
    const { auth, pending } = holder('write');
    const { fs, tried, states, chunk } = processOn(STARTED, NO_FAULT, { auth });
    await chunk().done;
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
    expect(states[1]?.[PROGRESS_PATH]?.contents).toContain(HELD_OFF_UNTIL);
    expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
    expect(pending()).toBeUndefined();
  });

  it('a league check without an answer still saves a pending hold-off first', async () => {
    const { auth } = holder('write');
    const { fs, tried, chunk } = processOn(STARTED, NO_FAULT, { auth, gate: () => Promise.resolve({ kind: 'yield' }) });
    await chunk().done;
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, REPORT_PATH]);
    expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
  });
});

describe('a new pass', () => {
  const ALL = [A, B, C].map((entry) => key(entry)).toSorted(compareCanonicalKeys);
  const ENDED = { ...STARTED, [PROGRESS_PATH]: { contents: progressText({ completed: ALL }) } };

  it('starts on disk only with the dataset: a failed one leaves the ended pass', async () => {
    const { fs, chunk } = processOn(ENDED, failingOn(DATASET_PATH));
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${DATASET_PATH}`);
    expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: ALL, notBefore: PAUSED_UNTIL });
  });

  it('starts with the dataset, also when nothing was completed', async () => {
    const { fs, tried, chunk } = processOn(ENDED);
    await chunk(yieldAtOnce).done;
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
    expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [], notBefore: PAUSED_UNTIL });
  });
});

describe('a failed write', () => {
  it('P4: the dataset fails, progress holds the pause and not A', async () => {
    const { fs, tried, chunk } = processOn(STARTED, failingOn(DATASET_PATH));
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${DATASET_PATH}`);
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, REPORT_PATH]);
    expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL });
    const report = await reportOf(fs);
    expect(report?.records).toEqual([expect.objectContaining({ kind: 'run-failure' })]);
    expect(await processOn(await filesOf(fs)).chunk().done).toMatchObject({ kind: 'deferred', notBefore: PAUSED_UNTIL });
  });

  it('progress always fails: the dataset holds A, the old progress stays, and the memory holds the pause', async () => {
    const unsavedPause = createUnsavedPause();
    const { fs, tried, chunk } = processOn(STARTED, failingOn(PROGRESS_PATH), { unsavedPause });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${PROGRESS_PATH}`);
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH, PROGRESS_PATH]);
    expect(await pricedInDataset(fs)).toContain(key(A));
    expect(await fs.readTextFile(PROGRESS_PATH)).toBe(STARTED[PROGRESS_PATH]?.contents);
    expect(unsavedPause.times).toEqual({ notBefore: PAUSED_UNTIL });
  });

  it('P6: only the first progress write fails, the run ends as without a failure', async () => {
    const { fs, logs, chunk } = processOn(STARTED, failingFirst(1));
    const outcome = await chunk(completeThenYield).done;
    expect(outcome.kind).toBe('yielded');
    expect(await progressOf(fs)).toMatchObject({ completed: [key(A), key(C)], notBefore: PAUSED_UNTIL });
    expect(logs).toEqual([expect.stringContaining(`disk full: ${PROGRESS_PATH}`)]);
  });

  it('P7: only the report and the writes after it succeed: the last try saves the pause and A', async () => {
    const { auth, pending } = holder('write');
    const unsavedPause = createUnsavedPause();
    const { fs, tried, chunk } = processOn(STARTED, { isFailing: (write) => write === 1 || write === 3 }, { auth, unsavedPause });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${PROGRESS_PATH}`);
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH, PROGRESS_PATH]);
    expect(await progressOf(fs)).toMatchObject({
      completed: [key(A), key(C)], notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL,
    });
    expect(pending()).toBeUndefined();
    expect(unsavedPause.times).toEqual({});
  });

  it('progress and the dataset fail once: the retry after the dataset saves and settles both times', async () => {
    const { auth, pending } = holder('write');
    const unsavedPause = createUnsavedPause();
    const { fs, tried, chunk } = processOn(STARTED, failingFirst(2), { auth, unsavedPause });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${DATASET_PATH}`);
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
    expect(await progressOf(fs)).toEqual({
      schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL,
    });
    expect(pending()).toBeUndefined();
    expect(unsavedPause.times).toEqual({});
  });

  it('P8: nothing can be written, the memory defers the next chunk, which saves the pause', async () => {
    const unsavedPause = createUnsavedPause();
    let isFull = true;
    const { fs, logs, chunk } = processOn(STARTED, { isFailing: () => isFull }, { unsavedPause });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${DATASET_PATH}`);

    const second = chunk();
    expect(await second.done).toMatchObject({ kind: 'deferred', notBefore: PAUSED_UNTIL });
    expect(second.visited).toEqual([]);
    expect(logs.some((line) => line.includes('in the memory of this process'))).toBe(true);
    expect(unsavedPause.times).toEqual({ notBefore: PAUSED_UNTIL });

    isFull = false;
    const third = await chunk().done;
    expect(third.kind).toBe('deferred');
    expect(unsavedPause.times).toEqual({});
    expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL });

    // A hand edit counts again once a file holds the pause.
    fs.setFile(PROGRESS_PATH, { contents: progressText({}) });
    const fourth = await chunk().done;
    expect(fourth.kind).toBe('completed');
  });

  it.each(REMAINS)('P12: the second progress write fails and leaves the %s temporary file: the first one stays', async (leaves) => {
    const files = { ...STARTED, [PROGRESS_PATH]: { contents: progressText({ completed: [key(C)], authHoldOffUntil: HELD_OFF_UNTIL }) } };
    const { fs, tried, chunk } = processOn(files, { isFailing: (write) => write === 3, leaves });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${PROGRESS_PATH}`);
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
    expect(await progressOf(fs)).toEqual({
      schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL,
    });
  });

  it.each([DATASET_PATH, PROGRESS_PATH])('without a pause, a failed write of %s adds no write', async (path) => {
    const unsavedPause = createUnsavedPause();
    const { tried, chunk } = processOn(STARTED, failingOn(path), { unsavedPause });
    await expect(chunk().done).rejects.toThrow(`disk full: ${path}`);
    expect(tried).toEqual([DATASET_PATH, ...(path === PROGRESS_PATH ? [PROGRESS_PATH] : []), REPORT_PATH]);
    expect(unsavedPause.times).toEqual({});
  });

  it('a hold-off that no progress write takes keeps its first instant', async () => {
    const { auth } = holder('write');
    const unsavedPause = createUnsavedPause();
    let isFull = true;
    const { fs, clock, chunk } = processOn(STARTED, { isFailing: (_write, path) => isFull && path === PROGRESS_PATH }, { auth, unsavedPause });
    await expect(chunk().done).rejects.toThrow('disk full');
    clock.set(plusHours(2));
    await expect(chunk().done).rejects.toThrow('disk full');
    expect(unsavedPause.times).toEqual({ authHoldOffUntil: HELD_OFF_UNTIL });
    isFull = false;
    await chunk().done;
    expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
  });

  it('a new hold-off after a past one starts now', async () => {
    const unsavedPause = createUnsavedPause();
    unsavedPause.times = { authHoldOffUntil: plusHours(-1) };
    const { fs, chunk } = processOn(STARTED, NO_FAULT, { auth: holder('write').auth, unsavedPause });
    await chunk().done;
    expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
  });
});
