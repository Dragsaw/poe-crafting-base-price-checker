import type { DatasetEntry, FakeFilesystemPort } from '@poe/contracts';
import { expect } from 'vitest';

import { DATASET_PATH, PROGRESS_PATH, REPORT_PATH, TRACKED_PATH } from '../run-chunk.ts';
import type { ChunkStep } from '../run-chunk.ts';
import type { RunStartCheck, SyncProfile } from '../sync-profile.ts';

export interface Gem {
  readonly name: string;
  readonly rank: number;
  readonly status: 'pinned' | 'active' | 'pruned';
}

export class GemRefusalError extends Error {}

export const PATHS = {
  tracked: 'data/gems/tracked.json',
  dataset: 'data/gems/dataset.json',
  report: 'data/gems/sync-report.json',
  progress: 'data/gems/sync-progress.json',
};

/** Not JSON, so a run that reads one of them fails. */
export const ROOT_FILES = Object.fromEntries(
  [TRACKED_PATH, DATASET_PATH, REPORT_PATH, PROGRESS_PATH].map((path) => [path, { contents: `root ${path}` }]),
);

export const gem = (name: string, rank: number, status: Gem['status'] = 'active'): Gem => ({ name, rank, status });
export const keyOf = (entry: Gem): string => `gem:${entry.name}`;

function isGem(value: unknown): value is Gem {
  return typeof value === 'object' && value !== null && 'name' in value && 'rank' in value && 'status' in value;
}

const parseTracked: SyncProfile<Gem>['parseTracked'] = (data) =>
  Array.isArray(data) && data.every((item) => isGem(item))
    ? { ok: true, value: { entries: data } }
    : { ok: false, reason: 'invalid', issues: [{ code: 'custom', path: ['gems'], message: 'not a list of gems' }] };

export function checkOf(dataset: readonly DatasetEntry[], overrides: Partial<RunStartCheck> = {}): RunStartCheck {
  return {
    coverageFigures: {},
    marked: [],
    records: [],
    excludedKeys: new Set(),
    orderDataset: dataset,
    gate: () => {},
    ...overrides,
  };
}

const completeStep: ChunkStep<Gem> = () => Promise.resolve({ kind: 'completed' });

export function gemProfile(overrides: Partial<SyncProfile<Gem>> = {}): SyncProfile<Gem> {
  return {
    paths: PATHS,
    refusals: [GemRefusalError],
    parseTracked,
    keyOf,
    // Highest rank first: neither the file order nor the key order.
    compareEntries: (left, right) => right.rank - left.rank,
    createStep: () => completeStep,
    checkRunStart: ({ dataset }) => Promise.resolve(checkOf(dataset)),
    ...overrides,
  };
}

export const GEMS = [gem('a', 1), gem('b', 3), gem('c', 2)];

export async function expectRootUntouched(fs: FakeFilesystemPort): Promise<void> {
  for (const [path, { contents }] of Object.entries(ROOT_FILES)) {
    // eslint-disable-next-line no-await-in-loop -- in-memory reads
    expect(await fs.readTextFile(path)).toBe(contents);
  }
}
