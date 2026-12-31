import type { FakeFilesystemPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { NO_FAULT } from '../../../test-support/faulty-disk.ts';
import type { DiskFault } from '../../../test-support/faulty-disk.ts';
import { rejectionOf } from '../../../test-support/rejection-of.ts';
import { LOCK_PATH, serialiseLock } from '../../lock.ts';
import { PROGRESS_PATH } from '../../run-chunk.ts';
import { createUnsavedPause, PAUSE_PATH } from '../pause-store.ts';
import type { PauseTimes } from '../pause-store.ts';
import { C, key, NOW, progressOf, run, scriptedStep } from '../test-support.ts';
import {
  completeThenYield,
  HELD_OFF_UNTIL,
  holder,
  pauseFileOf,
  PAUSED_UNTIL,
  pauseText,
  plusHours,
  processOn,
  STARTED,
} from './test-support.ts';

const BROKEN = '{broken';
const progressText = (times: PauseTimes): string =>
  JSON.stringify({ schemaVersion: '1.2.0', completed: [key(C)], ...times });

/** A disk that takes no write, and leaves an empty file for each, until `free` is called. */
function fullDisk(): { readonly fault: DiskFault; readonly free: () => void } {
  let isFull = true;
  return {
    fault: { isFailing: () => isFull, leaves: 'empty' },
    free: () => {
      isFull = false;
    },
  };
}

function remembering(times: PauseTimes) {
  const unsavedPause = createUnsavedPause();
  unsavedPause.times = times;
  return unsavedPause;
}

describe('a full disk that empties the files', () => {
  it('a hold-off that only the old progress file held is saved by a later chunk', async () => {
    const { fault, free } = fullDisk();
    const files = { ...STARTED, [PROGRESS_PATH]: { contents: progressText({ authHoldOffUntil: HELD_OFF_UNTIL }) } };
    const { fs, chunk } = processOn(files, fault, { unsavedPause: createUnsavedPause() });
    await rejectionOf(chunk(completeThenYield).done);
    free();
    const next = await chunk().done;
    expect(next.kind).toBe('deferred');
    expect(await pauseFileOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL });
  });

  it('a hold-off that only the old pause file held is saved by a later chunk', async () => {
    const { fault, free } = fullDisk();
    const files = { ...STARTED, [PAUSE_PATH]: { contents: pauseText({ authHoldOffUntil: HELD_OFF_UNTIL }) } };
    const { fs, chunk } = processOn(files, fault, { unsavedPause: remembering({ notBefore: PAUSED_UNTIL }) });
    await chunk().done;
    free();
    await chunk().done;
    expect(await pauseFileOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL });
  });
});

/** A session chunk on a full disk: it leaves an empty pause file, and the pause in memory. */
async function afterFullDisk() {
  const { fault, free } = fullDisk();
  const unsavedPause = createUnsavedPause();
  const built = processOn(STARTED, fault, { unsavedPause });
  await rejectionOf(built.chunk(completeThenYield).done);
  expect(await built.fs.readTextFile(PAUSE_PATH)).toBe('');
  free();
  return { ...built, unsavedPause };
}

describe('a cut-off pause file', () => {
  it('of this process counts for the exact pause in memory, and the next save replaces it', async () => {
    const { fs, chunk, unsavedPause } = await afterFullDisk();
    expect(await chunk().done).toMatchObject({ kind: 'deferred', notBefore: PAUSED_UNTIL });
    expect(await pauseFileOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [], notBefore: PAUSED_UNTIL });
    expect(unsavedPause).toEqual(createUnsavedPause());
  });

  it('of this process is deleted when progress takes the pause', async () => {
    const { fs, chunk } = await afterFullDisk();
    fs.setFile(PROGRESS_PATH, { contents: progressText({}) });
    await chunk().done;
    expect(await fs.readTextFile(PROGRESS_PATH)).not.toContain('authHoldOffUntil');
    expect(await progressOf(fs)).toMatchObject({ completed: [key(C)], notBefore: PAUSED_UNTIL });
    expect(await fs.exists(PAUSE_PATH)).toBe(false);
  });

  it('counts for 6 h and 24 h after a restart', async () => {
    const { fs } = await afterFullDisk();
    const next = processOn({ ...STARTED, [PAUSE_PATH]: { contents: '', modifiedAt: (await fs.lastModifiedAt(PAUSE_PATH)) ?? '' } });
    expect(await next.chunk().done).toMatchObject({ kind: 'deferred', notBefore: plusHours(6) });
  });

  it.each([
    { label: 'of another process, beside a live memory', times: { notBefore: PAUSED_UNTIL }, isPauseFileCut: false },
    { label: 'of this process, once the memory is past', times: { notBefore: NOW }, isPauseFileCut: true },
  ])('$label counts for 6 h and 24 h', async ({ times, isPauseFileCut }) => {
    const files = { ...STARTED, [PAUSE_PATH]: { contents: '', modifiedAt: NOW } };
    const { chunk } = processOn(files, NO_FAULT, { unsavedPause: { times, isPauseFileCut } });
    expect(await chunk().done).toMatchObject({ kind: 'deferred', notBefore: plusHours(6) });
  });
});

it('a new hold-off does not shorten a later one that only the old pause file held', async () => {
  const unsavedPause = createUnsavedPause();
  const files = { ...STARTED, [PAUSE_PATH]: { contents: pauseText({ authHoldOffUntil: plusHours(30) }) } };
  const { chunk } = processOn(files, fullDisk().fault, { auth: holder('write').auth, unsavedPause });
  await rejectionOf(chunk().done);
  expect(unsavedPause.times).toEqual({ authHoldOffUntil: plusHours(30) });
});

it('a failure before the order saves a remembered hold-off and keeps the completions', async () => {
  const { fs, chunk } = processOn(STARTED, NO_FAULT, {
    unsavedPause: remembering({ authHoldOffUntil: HELD_OFF_UNTIL }),
    catalogue: () => Promise.reject(new Error('EIO: catalogue')),
  });
  await expect(chunk().done).rejects.toThrow('EIO: catalogue');
  expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [key(C)], authHoldOffUntil: HELD_OFF_UNTIL });
});

it.each([
  { path: 'a deferred run', times: { notBefore: PAUSED_UNTIL } },
  { path: 'a failed run', times: { authHoldOffUntil: HELD_OFF_UNTIL } },
])('$path keeps an unreadable progress file, and the pause file takes the memory', async ({ times }) => {
  const unsavedPause = remembering(times);
  const { fs, chunk } = processOn({ ...STARTED, [PROGRESS_PATH]: { contents: BROKEN } }, NO_FAULT, { unsavedPause });
  // The outcome is `deferred` for the pause, and a throw for the hold-off.
  await Promise.allSettled([chunk().done]);
  expect(await fs.readTextFile(PROGRESS_PATH)).toBe(BROKEN);
  expect(await pauseFileOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [], ...times });
  expect(unsavedPause.times).toEqual({});
});

/** A run that finds `onLockRead` at its first read of the lock. */
async function deferredWith(onLockRead: (fs: FakeFilesystemPort) => void) {
  const unsavedPause = remembering({ notBefore: PAUSED_UNTIL });
  const built = processOn(STARTED, NO_FAULT, { unsavedPause });
  let isFirst = true;
  const fs: FakeFilesystemPort = {
    ...built.fs,
    async readTextFile(path) {
      if (path === LOCK_PATH && isFirst) {
        isFirst = false;
        onLockRead(built.fs);
      }
      return built.fs.readTextFile(path);
    },
  };
  const outcome = await run({ ...built.ports, fs }, scriptedStep().step);
  return { outcome, tried: built.tried, unsavedPause };
}

describe('a deferred run with a remembered pause', () => {
  it.each([
    { held: PROGRESS_PATH, contents: progressText({ authHoldOffUntil: HELD_OFF_UNTIL }) },
    { held: PAUSE_PATH, contents: pauseText({ authHoldOffUntil: HELD_OFF_UNTIL }) },
  ])('keeps the hold-off that $held holds', async ({ held, contents }) => {
    const unsavedPause = remembering({ notBefore: PAUSED_UNTIL });
    const { fs, chunk } = processOn({ ...STARTED, [held]: { contents } }, NO_FAULT, { unsavedPause });
    const outcome = await chunk().done;
    expect(outcome.kind).toBe('deferred');
    expect(await progressOf(fs)).toEqual({
      schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL,
    });
    expect(await fs.exists(PAUSE_PATH)).toBe(false);
  });

  it('writes nothing when its lock was taken over', async () => {
    const { outcome, tried } = await deferredWith((fs) => {
      fs.setFile(LOCK_PATH, { contents: serialiseLock({ pid: 7, startedAt: NOW }) });
    });
    expect(outcome.kind).toBe('deferred');
    expect(tried).toEqual([]);
  });

  it('stays deferred and keeps the memory when the lock cannot be read', async () => {
    const { outcome, tried, unsavedPause } = await deferredWith(() => {
      throw new Error('EIO: lock');
    });
    expect(outcome).toMatchObject({ kind: 'deferred', notBefore: PAUSED_UNTIL });
    expect(tried).toEqual([]);
    expect(unsavedPause.times).toEqual({ notBefore: PAUSED_UNTIL });
  });
});
