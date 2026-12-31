import {
  createFakeClockPort,
  createFakeFilesystemPort,
  createFakeGitPort,
  createFakeHttpPort,
  DatasetFileSchema,
  SYNC_PROGRESS_SCHEMA_VERSION,
  SyncProgressFileSchema,
  SyncReportFileSchema,
} from '@poe/contracts';
import type { DatasetEntry, FakeFilesystemPort, UnresolvableRecord } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { composeChunk } from '../compose-chunk.ts';
import { DataFileError } from '../load-data-file.ts';
import { PinnedCapExceededError } from '../pinned-cap.ts';
import { inputs, LEAGUES_BODY } from '../sync/test-support.ts';
import { rejectionOf } from '../test-support/rejection-of.ts';
import { TRADE_LEAGUES_URL } from '../trade/endpoints.ts';
import { LOCK_PATH, serialiseLock } from './lock.ts';
import { runChunk, TRACKED_PATH } from './run-chunk.ts';
import type { ChunkPorts, ChunkSetup, ChunkStep } from './run-chunk.ts';
import {
  datasetText,
  DEFAULT_STARVATION,
  FIVE_HOURS_AGO,
  NOW,
  PID,
  progressText,
  PUBLICATION,
  SEVEN_HOURS_AGO,
  shellPorts,
} from './run-chunk/test-support.ts';
import type { SyncProfile } from './sync-profile.ts';
import {
  checkOf,
  expectRootUntouched,
  gem,
  gemProfile,
  GemRefusalError,
  GEMS,
  keyOf,
  PATHS,
  ROOT_FILES,
} from './sync-profile/test-support.ts';
import type { Gem } from './sync-profile/test-support.ts';

const RUBY = gem('ruby', 1);
const RUBY_MARK: DatasetEntry = { entryKey: keyOf(RUBY), price: { state: 'unresolvable' } };
const RUBY_RECORD: UnresolvableRecord = {
  kind: 'unresolvable',
  entryKey: keyOf(RUBY),
  identifier: 'ruby',
  identifierKind: 'statId',
};

type Files = NonNullable<Parameters<typeof createFakeFilesystemPort>[0]>;

function gemChunk(files: Files = {}, tracked: unknown = GEMS) {
  const fs = createFakeFilesystemPort({
    ...ROOT_FILES,
    [PATHS.tracked]: { contents: JSON.stringify(tracked) },
    ...files,
  });
  const written = new Set<string>();
  const visited: string[] = [];
  let gateCalls = 0;
  const setup: ChunkSetup<Gem> = {
    publication: PUBLICATION,
    starvationRecord: DEFAULT_STARVATION,
    step: (entry) => {
      visited.push(entry.name);
      const priced: DatasetEntry = { entryKey: keyOf(entry), price: { state: 'no-listings' }, lastAttemptedAt: NOW };
      return Promise.resolve({ kind: 'completed', entry: priced });
    },
    gate: () => {
      gateCalls += 1;
      return Promise.resolve({ kind: 'pass' });
    },
  };
  const { requests, catalogue } = shellPorts();
  const ports: ChunkPorts<Gem> = {
    fs: {
      ...fs,
      writeTextFile: (path, contents) => {
        written.add(path);
        return fs.writeTextFile(path, contents);
      },
    },
    clock: createFakeClockPort(NOW),
    pid: PID,
    git: createFakeGitPort({ [TRACKED_PATH]: FIVE_HOURS_AGO, [PATHS.tracked]: SEVEN_HOURS_AGO }),
    requests,
    catalogue,
    log: () => {},
    load: () => Promise.resolve(setup),
  };
  return { fs, ports, written, visited, gateCalls: () => gateCalls };
}

async function jsonAt(fs: FakeFilesystemPort, path: string): Promise<unknown> {
  return JSON.parse((await fs.readTextFile(path)) ?? 'null');
}

const reportAt = async (fs: FakeFilesystemPort) => SyncReportFileSchema.parse(await jsonAt(fs, PATHS.report));
const progressAt = async (fs: FakeFilesystemPort) => SyncProgressFileSchema.parse(await jsonAt(fs, PATHS.progress));
const datasetAt = async (fs: FakeFilesystemPort) => DatasetFileSchema.parse(await jsonAt(fs, PATHS.dataset));

describe('runChunk under a second descriptor (E01-REQ-08)', () => {
  it('completes, writes only the paths of the descriptor and keeps the root files (INV-13)', async () => {
    const { fs, ports, written } = gemChunk();

    const outcome = await runChunk(ports, gemProfile());

    expect(outcome.kind).toBe('completed');
    expect(written).toEqual(new Set([PATHS.dataset, PATHS.progress, PATHS.report]));
    const dataset = await datasetAt(fs);
    expect(dataset.entries.map((entry) => entry.entryKey)).toEqual(['gem:a', 'gem:b', 'gem:c']);
    const { figures } = await reportAt(fs);
    expect(figures.trackedListEditedAt).toEqual({ source: 'git-author-date', at: SEVEN_HOURS_AGO });
    await expectRootUntouched(fs);
  });

  it('visits in the order of the descriptor and skips a key completed before (INV-3)', async () => {
    const { fs, ports, visited } = gemChunk(
      { [PATHS.progress]: { contents: progressText(['gem:d']) } },
      [...GEMS, gem('d', 9)],
    );

    const outcome = await runChunk(ports, gemProfile());

    expect(visited).toEqual(['b', 'c', 'a']);
    expect(outcome.completed).toEqual(['gem:b', 'gem:c', 'gem:a']);
    const progress = await progressAt(fs);
    expect(progress.completed).toEqual(['gem:a', 'gem:b', 'gem:c', 'gem:d']);
  });

  it('reads the attempt times of its own dataset before its own order', async () => {
    const { ports, visited } = gemChunk({
      [PATHS.dataset]: {
        contents: datasetText([
          { key: 'gem:a', at: SEVEN_HOURS_AGO },
          { key: 'gem:b', at: FIVE_HOURS_AGO },
          { key: 'gem:c', at: SEVEN_HOURS_AGO },
        ]),
      },
    });

    await runChunk(ports, gemProfile());

    expect(visited).toEqual(['c', 'a', 'b']);
  });

  it('a fresh data/sync.lock: busy, with no step and no gate (INV-14)', async () => {
    const held = serialiseLock({ pid: 7, startedAt: FIVE_HOURS_AGO });
    const { ports, written, visited, gateCalls } = gemChunk({ [LOCK_PATH]: { contents: held } });

    const outcome = await runChunk(ports, gemProfile());

    expect(outcome.kind).toBe('busy');
    expect(visited).toEqual([]);
    expect(gateCalls()).toBe(0);
    expect(written).toEqual(new Set());
  });

  it('a pause in its progress file defers the run, and its report takes the broken lock', async () => {
    const notBefore = '2026-09-26T13:00:00.000Z';
    const { fs, ports, written, visited } = gemChunk({
      [LOCK_PATH]: { contents: serialiseLock({ pid: 7, startedAt: SEVEN_HOURS_AGO }) },
      [PATHS.progress]: {
        contents: JSON.stringify({ schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION, completed: [], notBefore }),
      },
    });

    const outcome = await runChunk(ports, gemProfile());

    expect(outcome).toMatchObject({ kind: 'deferred', notBefore });
    expect(visited).toEqual([]);
    expect(written).toEqual(new Set([PATHS.report]));
    const report = await reportAt(fs);
    expect(report.records).toEqual([expect.objectContaining({ kind: 'stale-lock-broken' })]);
  });

  it('an invalid tracked file: the error and the record name its path', async () => {
    const { fs, ports } = gemChunk({}, { not: 'gems' });

    const error = await rejectionOf(runChunk(ports, gemProfile()));

    expect(error).toBeInstanceOf(DataFileError);
    expect(error).toHaveProperty('path', PATHS.tracked);
    const message = `${PATHS.tracked}: invalid: gems: not a list of gems`;
    expect(error).toHaveProperty('message', message);
    const report = await reportAt(fs);
    expect(report.records).toEqual([{ kind: 'run-failure', reason: 'unrecoverable-error', message }]);
    await expectRootUntouched(fs);
  });

  it('a 429 writes its pause into the progress file of the descriptor only', async () => {
    const { fs, ports } = gemChunk();
    const load: ChunkPorts<Gem>['load'] = async (context) => ({
      ...(await ports.load(context)),
      step: () => Promise.resolve({ kind: 'yielded', retryAfterMs: 3_600_000 }),
    });

    const outcome = await runChunk({ ...ports, load }, gemProfile());

    expect(outcome.kind).toBe('yielded');
    expect(await progressAt(fs)).toMatchObject({ completed: [], notBefore: '2026-09-26T13:00:00.000Z' });
    await expectRootUntouched(fs);
  });

  it('a step throw: the failure record carries the key of the descriptor', async () => {
    const { fs, ports } = gemChunk({}, [RUBY]);
    const failure = new Error('boom');
    const load: ChunkPorts<Gem>['load'] = async (context) => ({
      ...(await ports.load(context)),
      step: () => Promise.reject(failure),
    });

    await expect(runChunk({ ...ports, load }, gemProfile())).rejects.toBe(failure);

    const report = await reportAt(fs);
    expect(report.records).toEqual([
      { kind: 'run-failure', reason: 'unrecoverable-error', entryKey: 'gem:ruby', message: 'boom' },
    ]);
  });

  it('an excluded key is not visited, and its mark and record are published', async () => {
    const { fs, ports, visited } = gemChunk({}, [...GEMS, RUBY]);
    const profile = gemProfile({
      checkRunStart: ({ dataset }) =>
        Promise.resolve(
          checkOf(dataset, { marked: [RUBY_MARK], records: [RUBY_RECORD], excludedKeys: new Set([keyOf(RUBY)]) }),
        ),
    });

    await runChunk(ports, profile);

    expect(visited).toEqual(['b', 'c', 'a']);
    const dataset = await datasetAt(fs);
    expect(dataset.entries).toContainEqual(RUBY_MARK);
    const report = await reportAt(fs);
    expect(report.records).toEqual([RUBY_RECORD]);
  });

  it('a run-start gate that throws: check records, then the failure; no request, dataset or progress', async () => {
    const { fs, ports, written, visited, gateCalls } = gemChunk({}, [RUBY]);
    const refusal = new GemRefusalError('an illegal gem');
    const profile = gemProfile({
      checkRunStart: ({ dataset }) =>
        Promise.resolve(
          checkOf(dataset, {
            coverageFigures: { coverage: 0.5, rankableClassCount: 2 },
            marked: [RUBY_MARK],
            records: [RUBY_RECORD],
            gate: () => {
              throw refusal;
            },
          }),
        ),
    });

    await expect(runChunk(ports, profile)).rejects.toBe(refusal);

    expect(gateCalls()).toBe(0);
    expect(visited).toEqual([]);
    expect(written).toEqual(new Set([PATHS.report]));
    const report = await reportAt(fs);
    expect(report.records).toEqual([
      RUBY_RECORD,
      { kind: 'run-failure', reason: 'unrecoverable-error', message: 'an illegal gem' },
    ]);
    expect(report.figures).toMatchObject({ coverage: 0.5, rankableClassCount: 2 });
    expect(await fs.exists(LOCK_PATH)).toBe(false);
  });
});

function composed(tracked: readonly Gem[], profile: SyncProfile<Gem>) {
  const http = createFakeHttpPort({ [`GET ${TRADE_LEAGUES_URL}`]: { status: 200, headers: {}, body: LEAGUES_BODY } });
  const fs = createFakeFilesystemPort({
    ...inputs([]),
    ...ROOT_FILES,
    [PATHS.tracked]: { contents: JSON.stringify(tracked) },
  });
  const chunk = composeChunk(
    {
      fs,
      http,
      clock: createFakeClockPort(NOW),
      git: createFakeGitPort(),
      wait: () => Promise.resolve(),
      userAgent: 'poe-crafting-base-price-checker/0.0.0 (contact: someone@example.test)',
      pid: PID,
      log: () => {},
    },
    profile,
  );
  return { chunk, fs, http };
}

describe('composeChunk under a second descriptor (E01-REQ-08)', () => {
  it('prices with the step of the descriptor', async () => {
    const priced: string[] = [];
    const step: ChunkStep<Gem> = (entry) => {
      priced.push(entry.name);
      return Promise.resolve({ kind: 'completed' });
    };
    const profile = gemProfile({ createStep: () => step });
    const { chunk, fs } = composed(GEMS, profile);

    const outcome = await chunk.run();

    expect(outcome.kind).toBe('completed');
    expect(priced).toEqual(['b', 'c', 'a']);
    await expectRootUntouched(fs);
  });

  it('a pinned excess names the tracked path of the descriptor, before any request', async () => {
    const { chunk, http } = composed([gem('p', 1, 'pinned')], gemProfile());

    const error = await rejectionOf(chunk.run());

    expect(error).toBeInstanceOf(PinnedCapExceededError);
    expect(error).toHaveProperty('message', expect.stringMatching(/^data\/gems\/tracked\.json: 1 pinned entries/));
    expect(http.requests).toEqual([]);
  });
});
