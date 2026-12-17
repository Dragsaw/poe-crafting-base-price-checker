import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  canonicalKey,
  CatalogueItemsFileSchema,
  createFakeClockPort,
  DatasetEntrySchema,
  TrackedFileSchema,
} from '@poe/contracts';
import type { CurrencyRate, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { RECORDED_LEAGUE } from '../test-support/recorded-league.ts';
import { createTradeClient } from '../trade/client.ts';
import { FIXTURE_WORKLOAD_PATH, pricingFixtureName, searchFixtureName } from './fixture-names.ts';
import { createFixtureHttpPort, readPricingFixtures } from './fixture-port.ts';
import { createPricingStep, FETCH_LIMIT } from './price-entry.ts';
import { itemTypesOf } from './search-body.ts';

// Real captured responses (NFR-2). The config and the workload are read, never written:
// the fixture digests depend on them.

const ROOT = new URL('../../../../', import.meta.url);
const FIXTURES_DIR = fileURLToPath(new URL('fixtures/', ROOT));
const NOW = '2026-09-26T12:00:00.000Z';

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(new URL(path, ROOT), 'utf8'));
}

function readFrozen(path: string): unknown {
  return JSON.parse(readFileSync(new URL(`test/fixtures/frozen-data/${path}`, ROOT), 'utf8'));
}

const league = RECORDED_LEAGUE;
// Pinned, not read from the player's `data/currencies.json`: a rate edit must not turn the
// suite red. The fixture digests do not depend on rates.
const PINNED_AS_OF = '2026-09-26T00:00:00Z';
const rates: CurrencyRate[] = [
  { currencyId: 'divine', rate: 1, source: 'measured', league, asOf: PINNED_AS_OF },
  { currencyId: 'exalted', rate: 0.002012, source: 'measured', league, asOf: PINNED_AS_OF },
  { currencyId: 'chaos', rate: 0.13078, source: 'measured', league, asOf: PINNED_AS_OF },
];
const itemTypes = itemTypesOf(CatalogueItemsFileSchema.parse(readFrozen('catalogue/items.json')));
const tracked = TrackedFileSchema.parse(readJson(FIXTURE_WORKLOAD_PATH)).entries.filter(
  (entry) => entry.status !== 'pruned',
);

interface RecordedListing {
  readonly listing?: { readonly price?: { readonly amount?: number; readonly currency?: string } };
}

async function priceWithCaptures(entry: TrackedEntry) {
  const fixtures = await readPricingFixtures(FIXTURES_DIR);
  const http = createFixtureHttpPort(fixtures);
  const clock = createFakeClockPort(NOW);
  const step = createPricingStep({
    client: createTradeClient({ http, clock, wait: () => Promise.resolve(), userAgent: 'test (x@y.test)' }),
    league,
    rates,
    itemTypes,
    dataset: [],
    clock,
  });
  const result = await step(entry);
  return { fixtures, http, result };
}

describe('createPricingStep against the recorded captures', () => {
  it('has a recorded search for every non-pruned workload entry', async () => {
    expect(tracked.length).toBeGreaterThan(0);
    const fixtures = await readPricingFixtures(FIXTURES_DIR);
    for (const entry of tracked) {
      const name = searchFixtureName(entry, league, itemTypes);
      expect(fixtures.has(name), `${canonicalKey(entry)} → ${name}`).toBe(true);
    }
  });

  it.each(tracked.map((entry) => [canonicalKey(entry), entry] as const))(
    '%s: one search, one fetch of ≤10 ids, priced from the captured listings',
    async (_key, entry) => {
      const { fixtures, http, result } = await priceWithCaptures(entry);

      expect(http.requests.map((request) => request.method)).toEqual(['POST', 'GET']);
      const [search, fetch] = http.requests;
      const searchAnswer = JSON.parse(fixtures.get(pricingFixtureName(search ?? { method: 'POST', url: '' })) ?? '{}') as {
        id: string;
        result: string[];
      };
      const fetchIds = new URL(fetch?.url ?? '').pathname.split('/').at(-1)?.split(',') ?? [];
      expect(fetchIds.length).toBeLessThanOrEqual(FETCH_LIMIT);
      expect(fetchIds).toEqual(searchAnswer.result.slice(0, FETCH_LIMIT));

      const captured = (
        JSON.parse(fixtures.get(pricingFixtureName(fetch ?? { method: 'GET', url: '' })) ?? '{}') as {
          result: (RecordedListing | null)[];
        }
      ).result.filter((item) => item?.listing?.price?.amount !== undefined);
      const convertible = captured.filter((item) => rates.some((rate) => rate.currencyId === item?.listing?.price?.currency));

      expect(result.kind).toBe('completed');
      const priced = result.entry;
      expect(DatasetEntrySchema.parse(priced)).toEqual(priced);
      expect(priced?.lastSearchId).toBe(searchAnswer.id);
      expect(priced?.lastSearchLeague).toBe(league);
      expect(priced?.lastAttemptedAt).toBe(NOW);
      expect(priced?.price.state).toBe('priced');
      if (priced?.price.state !== 'priced') {
        return;
      }

      expect(priced.price.observation.sampleSize).toBe(convertible.length);
      expect(priced.price.observation.league).toBe(league);
    },
  );

  it('prices the mean of the two cheapest normalised captures', async () => {
    const results = await Promise.all(
      tracked.map(async (entry) => {
        const { result } = await priceWithCaptures(entry);
        return result;
      }),
    );
    const prices = results.flatMap(({ entry }) =>
      entry?.price.state === 'priced' ? entry.price.observation.priceDivine : [],
    );
    // Any-currency captures (AD-16), pinned rates, alch/regal skipped: 11+11 c → 1.4386, 9+10 c →
    // 1.2424, 50 ex + 6 c → 0.4426, 2+2 ex → 0.004 (below 1 c), 1+1 ex → 0.002 twice.
    // Recompute after the next `pnpm fixtures:record`.
    expect(prices.toSorted((a, b) => a - b)).toEqual([0.002, 0.002, 0.004, 0.4426, 1.2424, 1.4386]);
  });
});
