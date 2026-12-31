import { createFakeClockPort, createFakeFilesystemPort, DatasetFileSchema, SyncProgressFileSchema } from '@poe/contracts';
import type { FakeFiles, FakeFilesystemPort, TrackedEntry } from '@poe/contracts';

import { faultyDisk, NO_FAULT } from '../../../test-support/faulty-disk.ts';
import type { DiskFault } from '../../../test-support/faulty-disk.ts';
import { LOCK_PATH } from '../../lock.ts';
import { DATASET_PATH, PROGRESS_PATH } from '../../run-chunk.ts';
import type { ChunkPorts, StepResult } from '../../run-chunk.ts';
import { PAUSE_PATH } from '../pause-store.ts';
import { A, B, C, datasetText, harness, key, noListingsEntry, NOW, run, scriptedStep } from '../test-support.ts';

const HOUR_MS = 3_600_000;
export const plusHours = (hours: number): string => new Date(Date.parse(NOW) + hours * HOUR_MS).toISOString();
export const PAUSED_UNTIL = plusHours(1);
export const HELD_OFF_UNTIL = plusHours(24);

/** An earlier chunk of the pass priced C. */
export const STARTED: FakeFiles = {
  [DATASET_PATH]: { contents: datasetText([{ key: key(C), at: '2026-09-26T11:00:00.000Z' }]) },
  [PROGRESS_PATH]: { contents: JSON.stringify({ schemaVersion: '1.2.0', completed: [key(C)] }) },
};

export const pauseText = (fields: Record<string, string>): string =>
  JSON.stringify({ schemaVersion: '1.2.0', completed: [], ...fields });

/** A completes and B answers 429, as in the rows P2 and P4 to P8. */
export const completeThenYield = (entry: TrackedEntry): StepResult =>
  key(entry) === key(A)
    ? { kind: 'completed', entry: noListingsEntry(entry) }
    : { kind: 'yielded', retryAfterMs: HOUR_MS };

export const yieldAtOnce = (): StepResult => ({ kind: 'yielded', retryAfterMs: HOUR_MS });
export const completeAll = (entry: TrackedEntry): StepResult => ({ kind: 'completed', entry: noListingsEntry(entry) });

interface Holder {
  readonly auth: NonNullable<ChunkPorts['auth']>;
  /** Each hold-off that a run start handed over. */
  readonly heldOff: (string | undefined)[];
  readonly pending: () => 'write' | 'clear' | undefined;
}

export function holder(pending?: 'write' | 'clear'): Holder {
  let action = pending;
  const heldOff: (string | undefined)[] = [];
  const auth: NonNullable<ChunkPorts['auth']> = {
    settleHeldOffIfDue: (until) => {
      heldOff.push(until);
    },
    pendingHoldOff: () => action,
    holdOffApplied: (applied) => {
      action = action === applied ? undefined : action;
    },
  };
  return { auth, heldOff, pending: () => action };
}

/** One process on `files`: a run over a disk with `fault`. */
export function processOn(
  files: FakeFiles,
  fault: DiskFault = NO_FAULT,
  overrides: Parameters<typeof harness>[2] = {},
  at = NOW,
) {
  const clock = createFakeClockPort(at);
  const built = harness([A, B, C], files, { clock, ...overrides });
  const disk = faultyDisk(built.fs, clock, fault);
  const chunk = (script: (entry: TrackedEntry) => StepResult = completeAll) => {
    const { visited, step } = scriptedStep(script);
    return { visited, done: run({ ...built.ports, fs: disk.fs }, step) };
  };
  return { ...built, ...disk, clock, chunk };
}

/** Waits for a run that may throw. */
export async function endOf(done: Promise<unknown>): Promise<void> {
  try {
    await done;
  } catch {
    // The caller looks at the files.
  }
}

/** What a new process prices from `files`. A refused file ends it with a throw, and no request. */
export async function pricedAfterRestart(files: FakeFiles): Promise<readonly string[]> {
  const unlocked = Object.fromEntries(Object.entries(files).filter(([path]) => path !== LOCK_PATH));
  const { visited, done } = processOn(unlocked).chunk();
  await endOf(done);
  return visited;
}

/** `true` when a new process prices from `files` with no live hold-off, so it can send a probe. */
export async function canProbeAfterRestart(files: FakeFiles): Promise<boolean> {
  const unlocked = Object.fromEntries(Object.entries(files).filter(([path]) => path !== LOCK_PATH));
  const { auth, heldOff } = holder();
  const { visited, done } = processOn(unlocked, NO_FAULT, { auth }).chunk();
  await endOf(done);
  const isHeldOff = heldOff.some((until) => until !== undefined && Date.parse(until) > Date.parse(NOW));
  return visited.length > 0 && !isHeldOff;
}

const textOf = async (fs: FakeFilesystemPort, path: string): Promise<string> => (await fs.readTextFile(path)) ?? '';

export async function pauseFileOf(fs: FakeFilesystemPort): Promise<unknown> {
  return SyncProgressFileSchema.parse(JSON.parse(await textOf(fs, PAUSE_PATH)));
}

export async function pricedInDataset(fs: FakeFilesystemPort): Promise<string[]> {
  const dataset = DatasetFileSchema.parse(JSON.parse(await textOf(fs, DATASET_PATH)));
  return dataset.entries.filter(({ price }) => price.state === 'no-listings').map(({ entryKey }) => entryKey);
}

async function completedIn(fs: FakeFilesystemPort): Promise<readonly string[]> {
  try {
    return SyncProgressFileSchema.parse(JSON.parse(await textOf(fs, PROGRESS_PATH))).completed;
  } catch {
    // A run refuses this file, so it names no completion.
    return [];
  }
}

/** The completions in progress that the dataset lacks: with a damaged dataset, all but those of `STARTED`. */
export async function completionsNotInDataset(files: FakeFiles): Promise<readonly string[]> {
  const fs = createFakeFilesystemPort(files);
  const completed = await completedIn(fs);
  let known = [key(C)];
  try {
    known = await pricedInDataset(fs);
  } catch {
    // The failed dataset write lost C too, and no write order can prevent that.
  }
  return completed.filter((entryKey) => !known.includes(entryKey));
}

export const failingOn = (...paths: string[]): DiskFault => ({ isFailing: (_write, path) => paths.includes(path) });
export const failingFirst = (count: number): DiskFault => ({ isFailing: (write) => write <= count });
