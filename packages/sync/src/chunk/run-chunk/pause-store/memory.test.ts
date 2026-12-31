import type { FakeFilesystemPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LeagueMismatchError } from '../../../league/league-gate.ts';
import { SYNC_PROFILE_PATHS } from '../../../rare-jewels/profile-selection.ts';
import { NO_FAULT } from '../../../test-support/faulty-disk.ts';
import { LOCK_PATH, serialiseLock } from '../../lock.ts';
import { DATASET_PATH, PROGRESS_PATH, REPORT_PATH } from '../../run-chunk.ts';
import { createUnsavedPause } from '../pause-store.ts';
import type { PauseTimes } from '../pause-store.ts';
import { C, key, NOW, progressOf, run, scriptedStep } from '../test-support.ts';
import { completeThenYield, endOf, HELD_OFF_UNTIL, holder, PAUSED_UNTIL, plusHours, processOn, STARTED } from './test-support.ts';

const BROKEN = '{broken';
const OTHER_LOCK = { contents: serialiseLock({ pid: 7, startedAt: NOW }) };

function remembering(times: PauseTimes) {
  const unsavedPause = createUnsavedPause();
  unsavedPause.times = times;
  return unsavedPause;
}

it.each([
  ['before the order, with a hold-off write pending,', { auth: holder('write').auth, catalogue: () => Promise.reject(new Error('EIO: catalogue')) }],
  ['before the order', { catalogue: () => Promise.reject(new Error('EIO: catalogue')) }],
  ['on a league mismatch', { gate: () => Promise.reject(new LeagueMismatchError('Gone', ['Standard'])) }],
])('a failure %s saves a remembered hold-off and keeps the completions', async (_label, overrides) => {
  const unsavedPause = remembering({ authHoldOffUntil: HELD_OFF_UNTIL });
  const { fs, tried, chunk } = processOn(STARTED, NO_FAULT, { unsavedPause, ...overrides });
  await endOf(chunk().done);
  expect(tried).toEqual([REPORT_PATH, PROGRESS_PATH]);
  expect(await progressOf(fs)).toEqual({ schemaVersion: '1.2.0', completed: [key(C)], authHoldOffUntil: HELD_OFF_UNTIL });
  expect(unsavedPause.times).toEqual({});
});

it('a failure before the order saves no time that is past', async () => {
  const { tried, chunk } = processOn(STARTED, NO_FAULT, {
    unsavedPause: remembering({ authHoldOffUntil: plusHours(-1) }),
    catalogue: () => Promise.reject(new Error('EIO: catalogue')),
  });
  await expect(chunk().done).rejects.toThrow('EIO: catalogue');
  expect(tried).toEqual([REPORT_PATH]);
});

it.each([
  { path: 'a deferred run', times: { notBefore: PAUSED_UNTIL } },
  { path: 'a failed run', times: { authHoldOffUntil: HELD_OFF_UNTIL } },
])('$path keeps an unreadable progress file and the memory', async ({ times }) => {
  const unsavedPause = remembering(times);
  const { fs, chunk } = processOn({ ...STARTED, [PROGRESS_PATH]: { contents: BROKEN } }, NO_FAULT, { unsavedPause });
  await endOf(chunk().done);
  expect(await fs.readTextFile(PROGRESS_PATH)).toBe(BROKEN);
  expect(unsavedPause.times).toEqual(times);
});

it('a run that loses its lock during the report leaves the progress of the new owner', async () => {
  const unsavedPause = createUnsavedPause();
  const built = processOn(STARTED, { isFailing: (write) => write <= 3 }, { unsavedPause });
  const owned = JSON.stringify({ schemaVersion: '1.2.0', completed: [] });
  const fs: FakeFilesystemPort = {
    ...built.fs,
    async replaceTextFile(path, contents) {
      await built.fs.replaceTextFile(path, contents);
      if (path !== REPORT_PATH) {
        return;
      }
      built.fs.setFile(LOCK_PATH, OTHER_LOCK);
      built.fs.setFile(PROGRESS_PATH, { contents: owned });
    },
  };
  await expect(run({ ...built.ports, fs }, scriptedStep(completeThenYield).step)).rejects.toThrow(DATASET_PATH);
  expect(await fs.readTextFile(PROGRESS_PATH)).toBe(owned);
  expect(built.tried.at(-1)).toBe(REPORT_PATH);
  expect(unsavedPause.times).toEqual({ notBefore: PAUSED_UNTIL });
});

/** A deferred run that finds `onLockRead` at its first read of the lock. */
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
  it('keeps the hold-off that progress holds, and applies the pending action', async () => {
    const { auth, pending } = holder('write');
    const contents = JSON.stringify({ schemaVersion: '1.2.0', completed: [key(C)], authHoldOffUntil: plusHours(30) });
    const { fs, chunk } = processOn({ ...STARTED, [PROGRESS_PATH]: { contents } }, NO_FAULT, {
      auth,
      unsavedPause: remembering({ notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL }),
    });
    const outcome = await chunk().done;
    expect(outcome.kind).toBe('deferred');
    expect(await progressOf(fs)).toEqual({
      schemaVersion: '1.2.0', completed: [key(C)], notBefore: PAUSED_UNTIL, authHoldOffUntil: plusHours(30),
    });
    expect(pending()).toBeUndefined();
  });

  it('keeps a later pause that progress holds', async () => {
    const contents = JSON.stringify({ schemaVersion: '1.2.0', completed: [key(C)], notBefore: plusHours(3) });
    const { fs, chunk } = processOn({ ...STARTED, [PROGRESS_PATH]: { contents } }, NO_FAULT, {
      unsavedPause: remembering({ notBefore: PAUSED_UNTIL }),
    });
    expect(await chunk().done).toMatchObject({ kind: 'deferred', notBefore: plusHours(3) });
    expect(await progressOf(fs)).toMatchObject({ notBefore: plusHours(3) });
  });

  it('saves it, also when the progress file of the other profile is broken', async () => {
    const unsavedPause = remembering({ notBefore: PAUSED_UNTIL });
    const other = { [SYNC_PROFILE_PATHS['rare-jewels'].progress]: { contents: BROKEN } };
    const { fs, chunk } = processOn({ ...STARTED, ...other }, NO_FAULT, { unsavedPause });
    expect(await chunk().done).toMatchObject({ kind: 'deferred' });
    expect(await progressOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL });
    expect(unsavedPause.times).toEqual({});
  });

  it('writes nothing when its lock was taken over', async () => {
    const { outcome, tried } = await deferredWith((fs) => {
      fs.setFile(LOCK_PATH, OTHER_LOCK);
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
