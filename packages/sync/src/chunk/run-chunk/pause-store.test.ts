import { describe, expect, it } from 'vitest';

import { filesOf, NO_FAULT, REMAINS } from '../../test-support/faulty-disk.ts';
import { DATASET_PATH, PROGRESS_PATH, REPORT_PATH } from '../run-chunk.ts';
import { createUnsavedPause, PAUSE_PATH } from './pause-store.ts';
import {
  completeThenYield,
  failingFirst,
  failingOn,
  HELD_OFF_UNTIL,
  holder,
  pauseFileOf,
  PAUSED_UNTIL,
  pauseText,
  plusHours,
  pricedAfterRestart,
  pricedInDataset,
  processOn,
  STARTED,
  yieldAtOnce,
} from './pause-store/test-support.ts';
import { A, C, key, NOW, progressOf, reportOf, run, scriptedStep } from './test-support.ts';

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
    expect(JSON.parse(states[0]?.[PROGRESS_PATH]?.contents ?? '')).toMatchObject({
      completed: [key(C)],
      notBefore: PAUSED_UNTIL,
    });
    expect(await progressOf(fs)).toMatchObject({ completed: [key(A), key(C)], notBefore: PAUSED_UNTIL });
    expect(logs).toEqual([]);
  });

  it.each([undefined, 'clear'] as const)('P3: no pause, hold-off action %s: the order of before', async (action) => {
    const { tried, chunk } = processOn(STARTED, NO_FAULT, { auth: holder(action).auth });
    await chunk().done;
    expect(tried).toEqual([DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
  });

  it('a hold-off alone is a pause: both progress writes carry one instant', async () => {
    const { auth, pending } = holder('write');
    const { fs, tried, states, chunk } = processOn(STARTED, NO_FAULT, { auth });
    await chunk().done;
    expect(tried).toEqual([PROGRESS_PATH, DATASET_PATH, PROGRESS_PATH, REPORT_PATH]);
    expect(states[0]?.[PROGRESS_PATH]?.contents).toContain(HELD_OFF_UNTIL);
    expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
    expect(pending()).toBeUndefined();
  });
});

describe('a failed write', () => {
  it('P4: the dataset fails, progress holds the pause and not A', async () => {
    const { fs, chunk } = processOn(STARTED, failingOn(DATASET_PATH));
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${DATASET_PATH}`);
    expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL });
    const report = await reportOf(fs);
    expect(report?.records).toEqual([expect.objectContaining({ kind: 'run-failure' })]);
    expect(await fs.exists(PAUSE_PATH)).toBe(false);
    expect(await processOn(await filesOf(fs)).chunk().done).toMatchObject({ kind: 'deferred', notBefore: PAUSED_UNTIL });
  });

  it('a progress file that the first write emptied is repaired after the dataset fails too', async () => {
    const { fs, chunk } = processOn(STARTED, { isFailing: (write) => write === 1 || write === 3, leaves: 'empty' });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${DATASET_PATH}`);
    expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL });
  });

  it('P5: progress always fails, the pause file holds the pause and the dataset holds A', async () => {
    const { fs, tried, chunk } = processOn(STARTED, failingOn(PROGRESS_PATH));
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${PROGRESS_PATH}`);
    // A second write could damage the one good copy.
    expect(tried.filter((path) => path === PAUSE_PATH)).toHaveLength(1);
    expect(await pricedInDataset(fs)).toContain(key(A));
    expect(await pauseFileOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [], notBefore: PAUSED_UNTIL });
    const next = processOn(await filesOf(fs));
    expect(await next.chunk().done).toMatchObject({ kind: 'deferred', notBefore: PAUSED_UNTIL });
    expect(next.logs).toEqual([expect.stringContaining(`in ${PAUSE_PATH}`)]);
    expect(next.tried).toEqual([]);
  });

  it('P6: only the first progress write fails, the run ends as without a failure', async () => {
    const { fs, logs, chunk } = processOn(STARTED, failingFirst(1));
    const outcome = await chunk(completeThenYield).done;
    expect(outcome.kind).toBe('yielded');
    expect(await progressOf(fs)).toMatchObject({ completed: [key(A), key(C)], notBefore: PAUSED_UNTIL });
    expect(await fs.exists(PAUSE_PATH)).toBe(false);
    expect(logs).toEqual([expect.stringContaining(`disk full: ${PROGRESS_PATH}`)]);
  });

  it('P7: only the report and the writes after it succeed, and the pause is saved', async () => {
    // Progress, pause file, dataset, progress, pause file, then the report.
    const { fs, tried, chunk } = processOn(STARTED, { isFailing: (write) => write !== 3 && write < 6 });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${PROGRESS_PATH}`);
    expect(tried).toEqual([
      PROGRESS_PATH, PAUSE_PATH, DATASET_PATH, PROGRESS_PATH, PAUSE_PATH, REPORT_PATH, PROGRESS_PATH,
    ]);
    expect(await pricedAfterRestart(await filesOf(fs))).toEqual([]);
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
    fs.setFile(PROGRESS_PATH, { contents: pauseText({}) });
    const fourth = await chunk().done;
    expect(fourth.kind).toBe('completed');
  });

  it('P9 and P10: a hold-off goes to the pause file, then into the next good progress write', async () => {
    const first = holder('write');
    const { fs, chunk } = processOn(STARTED, failingOn(PROGRESS_PATH), { auth: first.auth });
    await expect(chunk().done).rejects.toThrow(`disk full: ${PROGRESS_PATH}`);
    expect(first.pending()).toBe('write');
    expect(await pauseFileOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });

    const second = holder();
    const next = processOn(await filesOf(fs), NO_FAULT, { auth: second.auth }, plusHours(2));
    await next.chunk().done;
    expect(second.heldOff).toEqual([HELD_OFF_UNTIL]);
    expect(await progressOf(next.fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
    expect(await next.fs.exists(PAUSE_PATH)).toBe(false);
  });

  it.each(REMAINS)('P12: the second progress write fails and leaves the %s file', async (leaves) => {
    const { fs, chunk } = processOn(STARTED, { isFailing: (write) => write === 3, leaves });
    await expect(chunk(completeThenYield).done).rejects.toThrow(`disk full: ${PROGRESS_PATH}`);
    expect(await pauseFileOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL });
    expect(await pricedAfterRestart(await filesOf(fs))).toEqual([]);
  });

  it('a pause file that already holds later times keeps them', async () => {
    const auth = holder().auth;
    const files = { ...STARTED, [PAUSE_PATH]: { contents: pauseText({ notBefore: NOW, authHoldOffUntil: HELD_OFF_UNTIL }) } };
    const { fs, chunk } = processOn(files, failingOn(PROGRESS_PATH), { auth });
    await expect(chunk(completeThenYield).done).rejects.toThrow('disk full');
    expect(await pauseFileOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL });
  });

  it('a pause file that cannot be deleted is logged, and the run ends as without a failure', async () => {
    const built = processOn({ ...STARTED, [PAUSE_PATH]: { contents: pauseText({ authHoldOffUntil: HELD_OFF_UNTIL }) } });
    const stuck = {
      ...built.fs,
      deleteFile: (path: string) =>
        path === PAUSE_PATH ? Promise.reject(new Error('EPERM')) : built.fs.deleteFile(path),
    };
    const outcome = await run({ ...built.ports, fs: stuck }, scriptedStep().step);
    expect(outcome.kind).toBe('completed');
    expect(built.logs).toEqual([`sync: deleting ${PAUSE_PATH} failed: Error: EPERM`]);
  });
});

describe('P11: a pause file that is no valid file', () => {
  const written = plusHours(-1);

  it.each(['', '{"schemaVersion":'])('%j pauses for 6 h from its file time', async (contents) => {
    const files = { ...STARTED, [PAUSE_PATH]: { contents, modifiedAt: written } };
    expect(await processOn(files).chunk().done).toMatchObject({ kind: 'deferred', notBefore: plusHours(5) });
  });

  it('holds the cookie off for 24 h from its file time, and refuses no run', async () => {
    const { auth, heldOff } = holder();
    const files = { ...STARTED, [PAUSE_PATH]: { contents: '', modifiedAt: written } };
    const { fs, chunk } = processOn(files, NO_FAULT, { auth }, plusHours(5));
    const outcome = await chunk().done;
    expect(outcome.kind).toBe('completed');
    expect(heldOff).toEqual([plusHours(23)]);
    expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: plusHours(23) });
    expect(await fs.exists(PAUSE_PATH)).toBe(false);
  });

  it('with no file time it is refused like a broken progress file, and stays', async () => {
    const { fs, chunk } = processOn({ ...STARTED, [PAUSE_PATH]: { contents: '' } });
    const { visited, done } = chunk();
    await expect(done).rejects.toThrow(PAUSE_PATH);
    expect(visited).toEqual([]);
    expect(await fs.readTextFile(PAUSE_PATH)).toBe('');
  });
});

