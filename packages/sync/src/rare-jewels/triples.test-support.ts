import {
  createFakeHttpPort,
  RARE_JEWELS_TRACKED_SCHEMA_VERSION,
  rareJewelCanonicalKey,
  SUPPORTED_SCHEMA_VERSION,
  WEIGHTS_SCHEMA_VERSION,
} from '@poe/contracts';
import type {
  createFakeFilesystemPort,
  DatasetEntry,
  FakeFilesystemPort,
  HttpRequest,
  HttpResponse,
  ModifierWeight,
  RareJewelArchetype,
  RareJewelTrackedEntry,
  WeightsPool,
} from '@poe/contracts';

import { CATALOGUE_STATS_PATH } from '../catalogue/catalogue-ids.ts';
import { WEIGHTS_PATH } from '../catalogue/weights-ids.ts';
import { listings, ok } from '../pricing/price-entry.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor, LEAGUE, LEAGUES_BODY } from '../sync-batch/test-support.ts';
import { TRADE_LEAGUES_URL, tradeFetchUrl, tradeSearchUrl } from '../trade/endpoints.ts';
import { EXACT_COUNT_STAT_ID } from './search-body.ts';
import { CRAFTING_PATHS, environmentFor, progressText, RARE_PATHS, recordingChanges } from './test-support.ts';

/** A frozen synthetic list, so a later curation breaks no test of the run (story 3.2). */

export const P1 = 'explicit.stat_1';
export const P2 = 'explicit.stat_2';
const P3 = 'explicit.stat_3';
export const S1 = 'explicit.stat_4';
export const S2 = 'explicit.stat_5';
const STATS = [P1, P2, P3, S1, S2];

export const ARCHETYPES: RareJewelArchetype[] = [
  { id: 'melee', name: 'Melee', jewelType: 'Ruby', summary: '', prefixStatIds: [P1, P2, P3], suffixStatIds: [S1, S2] },
];

export const triple = (statIds: RareJewelTrackedEntry['statIds'], over: Partial<RareJewelTrackedEntry> = {}): RareJewelTrackedEntry => ({
  kind: 'rare-jewel-3mod',
  jewelType: 'Ruby',
  split: '2P+1S',
  statIds,
  archetypeTags: ['melee'],
  status: 'active',
  ...over,
});

export const A = triple([P1, P2, S1]);
export const B = triple([P1, P3, S1]);
/** The only triple with `S2`. */
export const C = triple([P1, S1, S2], { split: '1P+2S' });
export const PRUNED = triple([P2, P3, S1], { status: 'pruned', prunedReason: 'mechanic_clash' });
export const LIST = [A, B, C, PRUNED];
export const keyOf = rareJewelCanonicalKey;

export const rareTrackedText = (entries: readonly RareJewelTrackedEntry[] = LIST): string =>
  JSON.stringify({ schemaVersion: RARE_JEWELS_TRACKED_SCHEMA_VERSION, archetypes: ARCHETYPES, entries });

/** A catalogue with every stat of the list and the exact-count stat, except the ones named. */
export const statsText = (...missing: string[]): string =>
  JSON.stringify({
    schemaVersion: SUPPORTED_SCHEMA_VERSION,
    result: [
      {
        id: 'explicit',
        label: 'Explicit',
        entries: [EXACT_COUNT_STAT_ID, ...STATS]
          .filter((id) => !missing.includes(id))
          .map((id) => ({ id, text: id, type: 'explicit' })),
      },
    ],
  });

interface RubyPools {
  /** Stats that share one mod group; with two stats of one triple that triple is illegal (GM-15). */
  readonly grouped?: readonly string[];
  readonly suffixStats?: readonly string[];
  readonly suffixCoverage?: WeightsPool['poolCoverage'];
}

export function rubyWeightsText({ grouped = [], suffixStats = [S1, S2], suffixCoverage = 'complete' }: RubyPools = {}): string {
  const tier = (statId: string): ModifierWeight => ({
    sourceModifierId: statId,
    tierLabel: 'T1',
    lines: [{ statId, ranges: [[1, 2]] }],
    modGroup: grouped.includes(statId) ? 'shared' : `group of ${statId}`,
    addsTags: [],
    blockedByTags: [],
    itemLevelMin: 1,
    weight: 100,
    weightSource: 'published',
  });
  return JSON.stringify({
    schemaVersion: WEIGHTS_SCHEMA_VERSION,
    gamePatch: '0.5.5',
    producer: { id: 'test', generatedAt: '2026-09-26T00:00:00Z' },
    bases: {
      jewel: {
        Ruby: {
          prefix: { poolCoverage: 'complete', entries: [P1, P2, P3].map((statId) => tier(statId)) },
          suffix: { poolCoverage: suffixCoverage, entries: suffixStats.map((statId) => tier(statId)) },
        },
      },
    },
  });
}

/** The first two are not JSON, so a run that reads one fails. The progress is read for its pause (AD-46). */
export const ROOT_SEEDS = {
  [CRAFTING_PATHS.dataset]: { contents: 'the frozen dataset' },
  [CRAFTING_PATHS.report]: { contents: 'the frozen report' },
  [CRAFTING_PATHS.progress]: { contents: progressText() },
};

export const RARE_SEEDS = {
  [RARE_PATHS.tracked]: { contents: rareTrackedText() },
  [CATALOGUE_STATS_PATH]: { contents: statsText() },
  [WEIGHTS_PATH]: { contents: rubyWeightsText() },
};

const SEARCH_ID = 'S0';
export const LEAGUE_CHECK = `GET ${TRADE_LEAGUES_URL}`;
export const SEARCH = `POST ${tradeSearchUrl(LEAGUE)}`;

/** Each search finds one listing at 1 divine. */
export const PRICED_ANSWERS: Readonly<Record<string, HttpResponse>> = {
  [LEAGUE_CHECK]: { status: 200, headers: {}, body: LEAGUES_BODY },
  [SEARCH]: ok({ id: SEARCH_ID, complexity: 1, result: ['L1'], total: 1 }),
  [`GET ${tradeFetchUrl(['L1'], SEARCH_ID)}`]: ok(listings([[1, 'divine']])),
};

export interface RareSetup {
  /** Files beside, or in place of, the synthetic inputs. */
  readonly seeded?: NonNullable<Parameters<typeof createFakeFilesystemPort>[0]>;
  readonly answers?: Readonly<Record<string, HttpResponse>>;
  /** Runs before the answer to each search. */
  readonly onSearch?: (fs: FakeFilesystemPort) => void;
}

/** `sync:batch` with the profiles that this build registers, over the synthetic list. */
export function rareBatch({ seeded, answers, onSearch }: RareSetup = {}) {
  const logs: string[] = [];
  const built = dependenciesFor(LEAGUE, {
    env: environmentFor('rare-jewels'),
    seeded: { ...ROOT_SEEDS, ...RARE_SEEDS, ...seeded },
  });
  const fake = createFakeHttpPort({ ...PRICED_ANSWERS, ...answers });
  const http = {
    requests: fake.requests,
    send: (request: HttpRequest) => {
      if (request.method === 'POST') {
        onSearch?.(built.fs);
      }
      return fake.send(request);
    },
  };
  const recorded = recordingChanges(built.fs);
  const dependencies = {
    ...built.deps,
    fs: recorded.fs,
    http,
    log: (line: string) => {
      logs.push(line);
    },
  };
  return { ...built, deps: dependencies, http, logs, changes: recorded.changes, run: () => syncCommand(dependencies) };
}

/** The keys of the triples searched for, in request order. */
export function searchedKeys(requests: readonly HttpRequest[]): string[] {
  return requests
    .filter(({ method }) => method === 'POST')
    .map(({ body }) => {
      const { query } = JSON.parse(String(body)) as {
        query: { type: RareJewelTrackedEntry['jewelType']; stats: [{ filters: { id: string }[] }] };
      };
      const ids = query.stats[0].filters.map(({ id }) => id).filter((id) => id !== EXACT_COUNT_STAT_ID);
      return keyOf({ jewelType: query.type, statIds: ids });
    });
}

export function pricedEntry(entry: RareJewelTrackedEntry, league: string, observedAt: string): DatasetEntry {
  return {
    entryKey: keyOf(entry),
    price: {
      state: 'priced',
      observation: {
        league,
        observedAt,
        priceDivine: 7,
        sampleSize: 1,
        exchangeObservation: { currencyId: 'divine', rate: 1, source: 'measured', league, asOf: observedAt },
      },
    },
    lastAttemptedAt: observedAt,
    lastSearchId: 'old',
    lastSearchLeague: league,
  };
}

export const rareDatasetText = (league: string, entries: readonly DatasetEntry[]): string =>
  JSON.stringify({
    schemaVersion: SUPPORTED_SCHEMA_VERSION,
    league,
    generatedAt: '2026-09-25T00:00:00.000Z',
    entries,
    currencyRates: [],
  });
