/** A league change in both profiles: no rates, then rates, then the first price (AD-9, AD-19, AD-20). */

import { canonicalKey, createFakeClockPort, DatasetFileSchema, SUPPORTED_SCHEMA_VERSION } from '@poe/contracts';
import type { DatasetEntry, FakeFiles, HttpRequest, HttpResponse, TrackedEntry } from '@poe/contracts';
import { rank } from '@poe/core';
import { expect, it } from 'vitest';

import { CURRENCIES_PATH } from '../pricing/load-currencies.ts';
import { listings, ok, rate } from '../pricing/price-entry.test-support.ts';
import type { SyncProfileName } from '../rare-jewels/profile-selection.ts';
import { CRAFTING_PATHS, environmentFor, RARE_PATHS } from '../rare-jewels/test-support.ts';
import { A, B, C, keyOf, pricedEntry, RARE_SEEDS, rareDatasetText, rareTrackedText, searchedKeys } from '../rare-jewels/triples.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor, ENTRY, LEAGUE, LEAGUES_BODY } from './test-support.ts';
import { filesOf } from '../test-support/faulty-disk.ts';
import { shellDataInputs } from '../test-support/shell-data-inputs.ts';

const OLD_LEAGUE = 'Standard';
const BEFORE = '2026-09-25T00:00:00.000Z';
const CHANGE = Date.parse('2026-09-26T12:00:00.000Z');
const HOUR_MS = 3_600_000;

const ratesOf = (league: string): string =>
  JSON.stringify({ schemaVersion: SUPPORTED_SCHEMA_VERSION, rates: [rate('divine', 1, league)] });

/** The files of one profile, and one `sync:batch` run after the other over them. */
function host(profile: SyncProfileName, seeded: FakeFiles, keyOfSearch: (request: HttpRequest) => string) {
  const datasetPath = profile === 'rare-jewels' ? RARE_PATHS.dataset : CRAFTING_PATHS.dataset;
  let files = seeded;
  let runs = 0;
  return async (rateLeague: string, listed: readonly string[]): Promise<ReadonlyMap<string, DatasetEntry>> => {
    const built = dependenciesFor(LEAGUE, {
      env: environmentFor(profile),
      seeded: { ...files, [CURRENCIES_PATH]: { contents: ratesOf(rateLeague) } },
    });
    const send = (request: HttpRequest): Promise<HttpResponse> => {
      if (request.method === 'POST') {
        const result = listed.includes(keyOfSearch(request)) ? ['L1'] : [];
        return Promise.resolve(ok({ id: `S${String(runs)}`, complexity: 1, result, total: result.length }));
      }
      return Promise.resolve(request.url.includes('/fetch/') ? ok(listings([[2, 'divine']])) : { status: 200, headers: {}, body: LEAGUES_BODY });
    };
    const clock = createFakeClockPort(new Date(CHANGE + runs * HOUR_MS).toISOString());
    runs += 1;
    expect(await syncCommand({ ...built.deps, http: { send }, clock })).toBe(0);
    expect(built.err).toEqual([]);
    files = await filesOf(built.fs);
    const { entries } = DatasetFileSchema.parse(JSON.parse((await built.fs.readTextFile(datasetPath)) ?? ''));
    return new Map(entries.map((entry) => [entry.entryKey, entry]));
  };
}

const levelOf = (request: HttpRequest): string => /"ilvl":\{"min":(\d+)/.exec(String(request.body))?.[1] ?? 'none';
const base = (itemLevelMin: number): TrackedEntry => ({ ...ENTRY, itemLevelMin });
const [LOW, MID, HIGH] = [base(80), base(81), base(82)];
/** Pruned with a price of the new league, which must not end the old prices. */
const PRUNED: TrackedEntry = { ...base(79), status: 'pruned', prunedReason: 'never sells' };
const TRACKED = [LOW, MID, HIGH, PRUNED];

function published(entry: TrackedEntry, priceDivine: number, league = OLD_LEAGUE): DatasetEntry {
  return {
    entryKey: canonicalKey(entry),
    price: {
      state: 'priced',
      observation: { league, observedAt: BEFORE, priceDivine, sampleSize: 5, exchangeObservation: rate('divine', 1, league) },
    },
    lastAttemptedAt: BEFORE,
    lastSearchId: 'old',
    lastSearchLeague: league,
  };
}

const rankedIn = (activeLeague: string, dataset: ReadonlyMap<string, DatasetEntry>) =>
  rank({ now: BEFORE, tracked: TRACKED, dataset: dataset.values().toArray(), weights: undefined, activeLeague, threshold: 0.25, craftingItemLevel: 82 });

/** What the page prints of the old league: order and price. */
const oldRows = (dataset: ReadonlyMap<string, DatasetEntry>): unknown[] =>
  rankedIn(OLD_LEAGUE, dataset).ordering.map((row) => (row.kind === 'raw' ? [row.entryKey, row.observation.priceDivine] : row));

it.each(['active', 'pinned'] as const)('crafting bases keep the old prices and order until the first price of the new league (first priced: %s)', async (status) => {
  const tracked = TRACKED.map((entry) => (entry === MID ? { ...entry, status } : entry));
  const start = new Map([published(LOW, 3), published(MID, 9), published(HIGH, 6), published(PRUNED, 1, LEAGUE)].map((entry) => [entry.entryKey, entry]));
  const run = host(
    'crafting-bases',
    {
      // One pinned entry needs two searches in a chunk.
      ...shellDataInputs({ tracked, league: LEAGUE, minChunkSearches: 2 }),
      [CRAFTING_PATHS.dataset]: { contents: rareDatasetText(OLD_LEAGUE, start.values().toArray()) },
    },
    levelOf,
  );
  const before = oldRows(start);
  expect(before).toHaveLength(3);
  const [low, mid, high] = [canonicalKey(LOW), canonicalKey(MID), canonicalKey(HIGH)];

  const noRates = await run(OLD_LEAGUE, ['80']);
  expect(oldRows(noRates)).toEqual(before);
  expect(rankedIn(LEAGUE, noRates).pricedInLeague).toBe(false);
  expect(noRates.get(low)).toStrictEqual({ ...start.get(low), lastAttemptedAt: '2026-09-26T12:00:00.000Z', lastSearchId: 'S1', lastSearchLeague: LEAGUE });
  expect(noRates.get(mid)).toStrictEqual({ ...start.get(mid), lastAttemptedAt: '2026-09-26T12:00:00.000Z', lastSearchId: 'S1', lastSearchLeague: LEAGUE, lastSearchEmpty: true });

  const rates = await run(LEAGUE, []);
  expect(oldRows(rates)).toEqual(before);
  expect(rankedIn(LEAGUE, rates).pricedInLeague).toBe(false);

  const first = await run(LEAGUE, ['81']);
  const page = rankedIn(LEAGUE, first);
  expect(page.pricedInLeague).toBe(true);
  expect(page.ordering.map((row) => (row.kind === 'raw' ? [row.entryKey, row.observation.priceDivine] : row))).toEqual([[mid, 2]]);
  // The empty searches of the new league count from here on.
  expect(page.noListings.map((entry) => entry.entryKey)).toEqual([low, high]);
  expect(first.get(mid)).not.toHaveProperty('lastSearchEmpty');

  const after = await run(LEAGUE, ['81']);
  expect(after.get(low)).toMatchObject({ price: { state: 'no-listings' }, lastSearchLeague: LEAGUE });
  expect(after.get(low)).not.toHaveProperty('lastSearchEmpty');
});

it('rare jewels record each answer of the new league at once, because no view shows the old one', async () => {
  const run = host(
    'rare-jewels',
    {
      ...RARE_SEEDS,
      [RARE_PATHS.tracked]: { contents: rareTrackedText([A, B, C]) },
      [RARE_PATHS.dataset]: { contents: rareDatasetText(OLD_LEAGUE, [A, B, C].map((entry) => pricedEntry(entry, OLD_LEAGUE, BEFORE))) },
    },
    (request) => searchedKeys([request])[0] ?? 'none',
  );
  const states = (dataset: ReadonlyMap<string, DatasetEntry>) => [A, B, C].map((entry) => dataset.get(keyOf(entry))?.price);
  const empty = { state: 'no-listings' };

  expect(states(await run(OLD_LEAGUE, [keyOf(A)]))).toEqual([{ state: 'not-yet-synced', reason: 'no-exchange-rate' }, empty, empty]);
  expect(states(await run(LEAGUE, []))).toEqual([empty, empty, empty]);
  const [first, ...others] = states(await run(LEAGUE, [keyOf(A)]));
  expect(first).toMatchObject({ state: 'priced', observation: { league: LEAGUE, priceDivine: 2 } });
  expect(others).toEqual([empty, empty]);
});
