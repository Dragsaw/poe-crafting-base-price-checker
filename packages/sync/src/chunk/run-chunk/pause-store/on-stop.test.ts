import type { FakeFilesystemPort } from '@poe/contracts';
import { expect, it } from 'vitest';

import { LOCK_PATH } from '../../lock.ts';
import { PROGRESS_PATH } from '../../run-chunk.ts';
import { savePauseOnStop } from '../pause-on-stop.ts';
import { createUnsavedPause } from '../pause-store.ts';
import type { PauseTimes } from '../pause-store.ts';
import { HELD_OFF_UNTIL, holder, PAUSED_UNTIL, processOn, STARTED } from './test-support.ts';
import { progressOf } from '../test-support.ts';

const NOT_SAVED = 'sync: the pause of this session is not saved';

async function stopWith(times: PauseTimes, overrides: Partial<FakeFilesystemPort> = {}, files = STARTED) {
  const unsaved = createUnsavedPause();
  unsaved.times = times;
  const { fs, clock } = processOn(files);
  const logs: string[] = [];
  const { auth } = holder();
  await savePauseOnStop({
    fs: { ...fs, ...overrides }, clock, pid: 1, auth, progressPath: PROGRESS_PATH, unsaved, log: (line) => {
      logs.push(line);
    },
  });
  expect(await fs.exists(LOCK_PATH)).toBe(false);
  return { fs, logs, unsaved };
}

it('saves a cookie hold-off that is alone', async () => {
  const { fs, logs, unsaved } = await stopWith({ authHoldOffUntil: HELD_OFF_UNTIL });
  expect(await progressOf(fs)).toMatchObject({ authHoldOffUntil: HELD_OFF_UNTIL });
  expect(unsaved.times).toEqual({});
  expect(logs).toEqual([]);
});

it('logs an error and does not throw it', async () => {
  const { logs } = await stopWith({ notBefore: PAUSED_UNTIL }, { createExclusive: () => Promise.reject(new Error('ENOSPC: lock')) });
  expect(logs).toEqual(['sync: saving the pause at the stop failed: Error: ENOSPC: lock']);
});

it('says so when an unreadable progress file refuses the pause', async () => {
  const files = { ...STARTED, [PROGRESS_PATH]: { contents: '{broken' } };
  const { logs, unsaved } = await stopWith({ notBefore: PAUSED_UNTIL }, {}, files);
  expect(logs).toEqual([NOT_SAVED]);
  expect(unsaved.times).toEqual({ notBefore: PAUSED_UNTIL });
});
