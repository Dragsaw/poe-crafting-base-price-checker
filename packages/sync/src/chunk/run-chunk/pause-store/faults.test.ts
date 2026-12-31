import type { FakeFiles, FakeFilesystemPort, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LeagueMismatchError } from '../../../league/league-gate.ts';
import { MalformedRequestError } from '../../../pricing/price-entry.ts';
import { filesOf, NO_FAULT, REMAINS } from '../../../test-support/faulty-disk.ts';
import type { Remains } from '../../../test-support/faulty-disk.ts';
import { rejectionOf } from '../../../test-support/rejection-of.ts';
import { LOCK_PATH, serialiseLock } from '../../lock.ts';
import { DATASET_PATH, PROGRESS_PATH, REPORT_PATH } from '../../run-chunk.ts';
import type { StepResult } from '../../run-chunk.ts';
import { createUnsavedPause } from '../pause-store.ts';
import {
  canProbeAfterRestart,
  completeAll,
  completeThenYield,
  completionsNotInDataset,
  endOf,
  HELD_OFF_UNTIL,
  holder,
  PAUSED_UNTIL,
  pricedAfterRestart,
  processOn,
  STARTED,
  yieldAtOnce,
} from './test-support.ts';
import { A, B, C, key, noListingsEntry, NOW, progressOf, run, scriptedStep } from '../test-support.ts';

/** Progress, the dataset, progress, the report: a retry comes only after the one fault. */
const WRITES = [1, 2, 3, 4];

const rejected = new MalformedRequestError(key(B), 'search', 400, noListingsEntry(B));
const ENDINGS = [
  { ending: 'a step 429', script: completeThenYield },
  {
    ending: 'a rejected request',
    script: (entry: TrackedEntry): StepResult => {
      if (key(entry) === key(A)) {
        return completeAll(entry);
      }
      throw rejected;
    },
  },
];

/** The files at each cut of a run in which one write fails, from the first save of the pause on. */
async function filesAfter(
  script: (entry: TrackedEntry) => StepResult,
  failing: number,
  leaves: Remains,
  pending?: 'write',
): Promise<readonly FakeFiles[]> {
  const { auth } = holder(pending);
  const { fs, states, failed, chunk } = processOn(STARTED, { isFailing: (write) => write === failing, leaves }, { auth });
  await endOf(chunk(script).done);
  expect(failed).toHaveLength(1);
  // A cut before that save loses the pause, as a crash at the 429 does.
  const saved = states.findIndex((files) => /notBefore|authHoldOffUntil/.test(files[PROGRESS_PATH]?.contents ?? ''));
  // Each replace has two states: the temporary file, then the new one.
  expect(saved).toBe(failing === 1 ? 4 : 1);
  return [...states.slice(saved), await filesOf(fs)];
}

const CASES = ENDINGS.flatMap((ending) =>
  REMAINS.flatMap((leaves) => WRITES.map((failing) => ({ ...ending, leaves, failing }))),
);

it.each(CASES)(
  '$ending, write $failing fails and leaves the $leaves file: no later cut loses the pause',
  async ({ script, leaves, failing }) => {
    const cuts = await filesAfter(script, failing, leaves);
    const priced = await Promise.all(cuts.map((files) => pricedAfterRestart(files)));
    const unknown = await Promise.all(cuts.map((files) => completionsNotInDataset(files)));
    expect(cuts.length).toBeGreaterThan(1);
    expect(priced.flat()).toEqual([]);
    expect(unknown.flat()).toEqual([]);
  },
);

it.each(REMAINS.flatMap((leaves) => WRITES.map((failing) => ({ leaves, failing }))))(
  'a cookie hold-off, write $failing fails and leaves the $leaves file: no later cut allows a probe',
  async ({ leaves, failing }) => {
    const cuts = await filesAfter(completeAll, failing, leaves, 'write');
    const allowed = await Promise.all(cuts.map((files) => canProbeAfterRestart(files)));
    const unknown = await Promise.all(cuts.map((files) => completionsNotInDataset(files)));
    expect(cuts.length).toBeGreaterThan(1);
    expect(allowed).not.toContain(true);
    expect(unknown.flat()).toEqual([]);
  },
);

/** A run whose first `count` reads of the lock fail. */
function failingLockReads(count: number) {
  const unsavedPause = createUnsavedPause();
  const built = processOn(STARTED, NO_FAULT, { unsavedPause });
  let left = count;
  const fs: FakeFilesystemPort = {
    ...built.fs,
    readTextFile: (path) => {
      if (path === LOCK_PATH && left > 0) {
        left -= 1;
        return Promise.reject(new Error('EIO: lock'));
      }
      return built.fs.readTextFile(path);
    },
  };
  return { fs, unsavedPause, ports: { ...built.ports, fs } };
}

describe('a throw between the 429 and the writes', () => {
  it('one failed lock read: the failure path saves the known pause', async () => {
    const { fs, ports } = failingLockReads(1);
    await expect(run(ports, scriptedStep(completeThenYield).step)).rejects.toThrow('EIO: lock');
    expect(await progressOf(fs)).toMatchObject({ completed: [key(A), key(C)], notBefore: PAUSED_UNTIL });
  });

  it('two failed lock reads: the memory holds it, and the next chunk saves it', async () => {
    const { fs, ports, unsavedPause } = failingLockReads(2);
    await expect(run(ports, scriptedStep(completeThenYield).step)).rejects.toThrow('EIO: lock');
    expect(unsavedPause.times).toEqual({ notBefore: PAUSED_UNTIL });
    const next = scriptedStep();
    const outcome = await run(ports, next.step);
    expect(outcome.kind).toBe('deferred');
    expect(next.visited).toEqual([]);
    expect(await progressOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL });
  });

  it('a lock that was taken over clears the memory, as the run writes nothing', async () => {
    const unsavedPause = createUnsavedPause();
    const { fs, tried, chunk } = processOn(STARTED, NO_FAULT, { unsavedPause });
    const outcome = await chunk((entry) => {
      fs.setFile(LOCK_PATH, { contents: serialiseLock({ pid: 7, startedAt: NOW }) });
      return completeThenYield(entry);
    }).done;
    expect(outcome.kind).toBe('dispossessed');
    expect(tried).toEqual([]);
    expect(unsavedPause.times).toEqual({});
  });
});

it('the memory saves a hold-off once: the pending action is applied by the deferred write', async () => {
  const { auth, pending } = holder('write');
  const unsavedPause = createUnsavedPause();
  let isFull = true;
  const { fs, chunk } = processOn(STARTED, { isFailing: () => isFull }, { auth, unsavedPause });
  const error = await rejectionOf(chunk(yieldAtOnce).done);
  expect(String(error)).toContain(DATASET_PATH);
  expect(pending()).toBe('write');
  isFull = false;
  await chunk().done;
  expect(pending()).toBeUndefined();
  expect(await progressOf(fs)).toMatchObject({ notBefore: PAUSED_UNTIL, authHoldOffUntil: HELD_OFF_UNTIL });
});

it.each([
  ['before the order', { catalogue: () => Promise.reject(new Error('EIO: catalogue')) }],
  ['on a league mismatch', { gate: () => Promise.reject(new LeagueMismatchError('Gone', ['Standard'])) }],
])('a hold-off left by a lost lock stays pending when the next run throws %s', async (_label, overrides) => {
  const { auth, pending } = holder('write');
  const { tried, chunk } = processOn(STARTED, NO_FAULT, { auth, unsavedPause: createUnsavedPause(), ...overrides });
  await rejectionOf(chunk().done);
  expect(tried).toEqual([REPORT_PATH]);
  expect(pending()).toBe('write');
});
