import { DatasetFileSchema, SyncProgressFileSchema, SyncReportFileSchema } from '@poe/contracts';
import type { FakeFilesystemPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { AUTH_STATUS_PATH } from '../auth-status/status-file.ts';
import { CATALOGUE_STATS_PATH } from '../catalogue/catalogue-ids.ts';
import { WEIGHTS_PATH } from '../catalogue/weights-ids.ts';
import { BREAK_MARKER_PATH, LOCK_PATH, serialiseLock } from '../chunk/lock.ts';
import { CONFIG_PATH } from '../load-config.ts';
import { ok, status } from '../pricing/price-entry.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { LEAGUE, NOW, THROTTLED } from '../sync-batch/test-support.ts';
import { EXACT_COUNT_STAT_ID } from './search-body.ts';
import { CRAFTING_PATHS, environmentFor, progressText, RARE_PATHS } from './test-support.ts';
import {
  A,
  B,
  C,
  keyOf,
  LEAGUE_CHECK,
  LIST,
  P1,
  P2,
  pricedEntry,
  PRUNED,
  rareBatch,
  rareDatasetText,
  rareTrackedText,
  rubyWeightsText,
  S1,
  S2,
  SEARCH,
  searchedKeys,
  statsText,
} from './triples.test-support.ts';
import type { RareSetup } from './triples.test-support.ts';

const OLD = '2026-09-25T00:00:00.000Z';
const LATER = '2026-09-26T13:00:00.000Z';
const STALE_LOCK = serialiseLock({ pid: 7, startedAt: '2026-09-26T05:00:00.000Z' });

const ILLEGAL = { [WEIGHTS_PATH]: { contents: rubyWeightsText({ grouped: [P1, P2] }) } };
const NO_COUNT_STAT = { [CATALOGUE_STATS_PATH]: { contents: statsText(EXACT_COUNT_STAT_ID) } };
const WRONG_LEAGUE = {
  [CONFIG_PATH]: { contents: JSON.stringify({ schemaVersion: '1.0.0', league: 'Gone League', minChunkSearches: 1 }) },
};

const takeLock = (fs: FakeFilesystemPort): void => {
  fs.setFile(LOCK_PATH, { contents: serialiseLock({ pid: 7, startedAt: NOW }) });
};

const sorted = (keys: readonly string[]): string[] => keys.toSorted((a, b) => Number(a > b) - Number(a < b));

async function parsed<T>(fs: FakeFilesystemPort, path: string, schema: { parse: (data: unknown) => T }): Promise<T> {
  return schema.parse(JSON.parse((await fs.readTextFile(path)) ?? ''));
}

async function recordsOf(fs: FakeFilesystemPort) {
  const { records } = await parsed(fs, RARE_PATHS.report, SyncReportFileSchema);
  return records;
}

async function priceStates(fs: FakeFilesystemPort): Promise<Record<string, string>> {
  const { entries } = await parsed(fs, RARE_PATHS.dataset, DatasetFileSchema);
  return Object.fromEntries(entries.map(({ entryKey, price }) => [entryKey, price.state]));
}

const rootFiles = (fs: FakeFilesystemPort): Promise<(string | undefined)[]> =>
  Promise.all(
    [CRAFTING_PATHS.tracked, CRAFTING_PATHS.dataset, CRAFTING_PATHS.report, CRAFTING_PATHS.progress].map((path) =>
      fs.readTextFile(path),
    ),
  );

describe('one complete pass (E03-REQ-04)', () => {
  it('searches each active key once, no pruned one, and prices it (INV-3, INV-4, INV-19)', async () => {
    // Not in key order, so the order of the file cannot pass for the order of the descriptor.
    const { run, fs, http, out } = rareBatch({
      seeded: { [RARE_PATHS.tracked]: { contents: rareTrackedText([C, PRUNED, A, B]) } },
    });

    expect(await run()).toBe(0);

    expect(out).toEqual(['pnpm sync:batch: completed, 3 completed']);
    // The canonical key breaks the tie of three entries that were never attempted.
    expect(searchedKeys(http.requests)).toEqual(sorted([A, B, C].map((entry) => keyOf(entry))));
    expect(await priceStates(fs)).toEqual({
      [keyOf(A)]: 'priced',
      [keyOf(B)]: 'priced',
      [keyOf(C)]: 'priced',
      [keyOf(PRUNED)]: 'not-yet-synced',
    });
    expect(await recordsOf(fs)).toEqual([]);
    const { completed } = await parsed(fs, RARE_PATHS.progress, SyncProgressFileSchema);
    expect(sorted(completed)).toEqual(
      sorted([A, B, C].map((entry) => keyOf(entry))),
    );
  });

  it('a lock that the other profile holds: busy, no request (INV-14)', async () => {
    const lock = serialiseLock({ pid: 7, startedAt: '2026-09-26T11:00:00.000Z' });
    const { run, http, out } = rareBatch({ seeded: { [LOCK_PATH]: { contents: lock } } });

    expect(await run()).toBe(0);

    expect(out).toEqual(['pnpm sync:batch: busy, 0 completed']);
    expect(http.requests).toEqual([]);
  });
});

describe('the catalogue and the pools (E03-REQ-05)', () => {
  it('one entry with a missing stat is unresolvable, and the other two are priced', async () => {
    const { run, fs, http } = rareBatch({
      seeded: {
        [RARE_PATHS.tracked]: { contents: rareTrackedText([A, B, C]) },
        [CATALOGUE_STATS_PATH]: { contents: statsText(S2) },
      },
    });

    expect(await run()).toBe(0);

    expect(await priceStates(fs)).toEqual({ [keyOf(A)]: 'priced', [keyOf(B)]: 'priced', [keyOf(C)]: 'unresolvable' });
    expect(searchedKeys(http.requests)).not.toContain(keyOf(C));
    expect(await recordsOf(fs)).toEqual([
      { kind: 'unresolvable', entryKey: keyOf(C), identifier: S2, identifierKind: 'statId' },
    ]);
  });

  it('an unresolvable entry whose stats all exist again is priced in this run', async () => {
    // Attempted one hour ago: without the recovery, its retry is not due.
    const published = { entryKey: keyOf(C), price: { state: 'unresolvable' }, lastAttemptedAt: '2026-09-26T11:00:00.000Z' } as const;
    const { run, fs } = rareBatch({
      seeded: {
        [RARE_PATHS.tracked]: { contents: rareTrackedText([C]) },
        [RARE_PATHS.dataset]: { contents: rareDatasetText(LEAGUE, [published]) },
      },
    });

    await run();

    expect(await priceStates(fs)).toEqual({ [keyOf(C)]: 'priced' });
  });

  it('a stat outside a partial pool: one log line, a price, and no new report field', async () => {
    const weights = rubyWeightsText({ suffixStats: [S1], suffixCoverage: 'partial' });
    const { run, fs, logs } = rareBatch({ seeded: { [WEIGHTS_PATH]: { contents: weights } } });

    await run();

    expect(logs).toEqual(['sync: unvalidated active triples: 1 (partial-pool)']);
    expect(await priceStates(fs)).toMatchObject({ [keyOf(C)]: 'priced' });
    const { figures, records } = await parsed(fs, RARE_PATHS.report, SyncReportFileSchema);
    expect(records).toEqual([]);
    expect(Object.keys(figures)).toEqual(['requestsBySource', 'notReachedCount']);
  });

  it('no Weights File: one log line, three prices and no record', async () => {
    const { run, fs, logs } = rareBatch();
    await fs.deleteFile(WEIGHTS_PATH);

    expect(await run()).toBe(0);

    expect(logs).toEqual(['sync: unvalidated active triples: 3 (weights-absent)']);
    expect(await priceStates(fs)).toMatchObject({ [keyOf(A)]: 'priced', [keyOf(B)]: 'priced', [keyOf(C)]: 'priced' });
    expect(await recordsOf(fs)).toEqual([]);
  });
});

describe('the refusals (E03-REQ-05, E03-REQ-08)', () => {
  it.each([
    ['all three faults', { ...NO_COUNT_STAT, ...ILLEGAL, ...WRONG_LEAGUE }, { named: EXACT_COUNT_STAT_ID, recordKind: 'run-failure', requests: 0 }],
    ['an illegal triple and a wrong league', { ...ILLEGAL, ...WRONG_LEAGUE }, { named: 'rare-jewel-mod-group', recordKind: 'cross-file-gate-failure', requests: 0 }],
    ['a wrong league', WRONG_LEAGUE, { named: 'Gone League', recordKind: 'league-mismatch', requests: 1 }],
  ])('%s: the first fault in the stated order decides', async (_label, seeded, { named, recordKind, requests }) => {
    const { run, fs, err, http } = rareBatch({ seeded });

    expect(await run()).toBe(1);

    expect(err).toEqual([expect.stringContaining(named)]);
    expect(http.requests).toHaveLength(requests);
    const records = await recordsOf(fs);
    expect(records.map(({ kind }) => kind)).toEqual([recordKind]);
  });

  it('the report of a refusal also holds the entries with a missing stat', async () => {
    const { run, fs } = rareBatch({
      seeded: { [CATALOGUE_STATS_PATH]: { contents: statsText(EXACT_COUNT_STAT_ID, S2) } },
    });

    expect(await run()).toBe(1);

    const records = await recordsOf(fs);
    expect(records.map(({ kind }) => kind)).toEqual(['unresolvable', 'run-failure']);
  });

  it('an illegal triple: one record with the check name, no request, no dataset or progress (INV-2)', async () => {
    const { run, fs, http, writes } = rareBatch({ seeded: ILLEGAL });

    expect(await run()).toBe(1);

    expect(await recordsOf(fs)).toEqual([
      {
        kind: 'cross-file-gate-failure',
        check: 'rare-jewel-mod-group',
        entryKey: keyOf(A),
        detail: `${P1} and ${P2} share a mod group`,
      },
    ]);
    expect(http.requests).toEqual([]);
    expect(writes).not.toContain(RARE_PATHS.dataset);
    expect(await fs.exists(RARE_PATHS.dataset)).toBe(false);
    expect(await fs.exists(RARE_PATHS.progress)).toBe(false);
  });

  it('no count stat: one run-failure that names it, no request, no dataset or progress', async () => {
    const { run, fs, http } = rareBatch({ seeded: NO_COUNT_STAT });

    expect(await run()).toBe(1);

    expect(await recordsOf(fs)).toEqual([
      {
        kind: 'run-failure',
        reason: 'unrecoverable-error',
        message: expect.stringContaining(EXACT_COUNT_STAT_ID) as string,
      },
    ]);
    expect(http.requests).toEqual([]);
    expect(await fs.exists(RARE_PATHS.dataset)).toBe(false);
    expect(await fs.exists(RARE_PATHS.progress)).toBe(false);
  });
});

it.each([
  ['a missing count stat', NO_COUNT_STAT],
  ['an illegal triple', ILLEGAL],
  ['a league mismatch', WRONG_LEAGUE],
])('%s keeps the published dataset and progress of this profile', async (_label, fault) => {
  const dataset = rareDatasetText(LEAGUE, [pricedEntry(A, LEAGUE, OLD)]);
  const progress = progressText({ completed: [keyOf(A)] });
  const { run, fs } = rareBatch({
    seeded: { [RARE_PATHS.dataset]: { contents: dataset }, [RARE_PATHS.progress]: { contents: progress }, ...fault },
  });

  expect(await run()).toBe(1);

  expect(await fs.readTextFile(RARE_PATHS.dataset)).toBe(dataset);
  expect(await fs.readTextFile(RARE_PATHS.progress)).toBe(progress);
});

describe('the root files in every end state (E03-REQ-06, INV-13)', () => {
  it.each<[string, RareSetup, string, number]>([
    ['complete', {}, 'completed, 3 completed', 0],
    ['complete after a stale lock', { seeded: { [LOCK_PATH]: { contents: STALE_LOCK } } }, 'completed, 3 completed', 0],
    ['a league mismatch', { seeded: WRONG_LEAGUE }, 'Gone League', 1],
    ['a 400', { answers: { [SEARCH]: status(400) } }, '400', 1],
    ['a 429', { answers: { [SEARCH]: THROTTLED } }, 'yielded', 0],
    ['a throw', { answers: { [SEARCH]: ok('not a search answer') } }, 'the trade search answered an unexpected body', 1],
    ['a 503', { answers: { [SEARCH]: status(503) } }, 'yielded', 0],
    ['a 429 on the league check', { answers: { [LEAGUE_CHECK]: THROTTLED } }, 'yielded, 0 completed', 0],
    ['a 503 on the league check', { answers: { [LEAGUE_CHECK]: status(503) } }, 'yielded, 0 completed', 0],
    ['a 400 on the league check', { answers: { [LEAGUE_CHECK]: status(400) } }, '400', 1],
    ['a lock taken over during the search', { onSearch: takeLock }, 'dispossessed', 0],
    ['busy', { seeded: { [LOCK_PATH]: { contents: serialiseLock({ pid: 7, startedAt: NOW }) } } }, 'busy', 0],
    ['deferred', { seeded: { [RARE_PATHS.progress]: { contents: progressText({ notBefore: LATER }) } } }, 'deferred', 0],
    ['a missing count stat', { seeded: NO_COUNT_STAT }, EXACT_COUNT_STAT_ID, 1],
    ['an illegal triple', { seeded: ILLEGAL }, 'rare-jewel-mod-group', 1],
  ])('%s: the same bytes, and only own files written', async (_label, setup, ending, code) => {
    const { run, fs, changes, out, err } = rareBatch(setup);
    const before = await rootFiles(fs);
    expect(before).not.toContain(undefined);

    expect(await run()).toBe(code);

    expect([...out, ...err]).toEqual([expect.stringContaining(ending)]);
    expect(await rootFiles(fs)).toEqual(before);
    const own = new Set([RARE_PATHS.dataset, RARE_PATHS.report, RARE_PATHS.progress, LOCK_PATH, BREAK_MARKER_PATH, AUTH_STATUS_PATH]);
    expect(changes).toContain(LOCK_PATH);
    expect(changes.filter((path) => !own.has(path))).toEqual([]);
  });
});

it('a 429 on the league check: the pause is in the progress file of this profile (INV-7)', async () => {
  const { run, fs, http } = rareBatch({ answers: { [LEAGUE_CHECK]: THROTTLED } });

  await run();

  const { notBefore } = await parsed(fs, RARE_PATHS.progress, SyncProgressFileSchema);
  expect(notBefore).toBe('2026-09-26T12:01:00.000Z');
  expect(http.requests).toHaveLength(1);
});

it('a 429 under this profile defers the next run of the crafting bases (INV-7)', async () => {
  const { run, deps, http, out } = rareBatch({ answers: { [SEARCH]: THROTTLED } });
  await run();
  const sent = http.requests.length;

  expect(await syncCommand({ ...deps, env: environmentFor(undefined) })).toBe(0);

  expect(out[1]).toMatch(/^pnpm sync:batch: deferred until /);
  expect(http.requests).toHaveLength(sent);
});

it('a price of another league stays with its league, and a new one has the active league (INV-12)', async () => {
  const carried = pricedEntry(A, 'Old League', OLD);
  const { run, fs } = rareBatch({
    seeded: {
      [RARE_PATHS.dataset]: {
        contents: rareDatasetText('Old League', [carried, pricedEntry(B, 'Old League', OLD)]),
      },
      // The pass has done A, so this run carries it.
      [RARE_PATHS.progress]: { contents: progressText({ completed: [keyOf(A)] }) },
    },
  });

  await run();

  const dataset = await parsed(fs, RARE_PATHS.dataset, DatasetFileSchema);
  const entryOf = (key: string) => dataset.entries.find(({ entryKey }) => entryKey === key);
  expect(dataset.league).toBe(LEAGUE);
  expect(entryOf(keyOf(A))).toEqual(carried);
  expect(entryOf(keyOf(B))?.price).toMatchObject({ state: 'priced', observation: { league: LEAGUE, observedAt: NOW, priceDivine: 1 } });
  expect(dataset.entries).toHaveLength(LIST.length);
});
