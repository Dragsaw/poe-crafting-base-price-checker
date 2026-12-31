import { createFakeClockPort, createFakeHttpPort, DatasetEntrySchema, rareJewelCanonicalKey } from '@poe/contracts';
import type { CurrencyRate, DatasetEntry, HttpResponse, RareJewelTrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { MalformedRequestError } from '../pricing/price-entry.ts';
import { ids, listings, ok, rate, status } from '../pricing/price-entry.test-support.ts';
import { rejectionOf } from '../test-support/rejection-of.ts';
import { createTradeClient } from '../trade/client.ts';
import { tradeFetchUrl, tradeSearchUrl } from '../trade/endpoints.ts';
import { CAPTURED_LEAGUE, CAPTURED_TRIPLE } from './captured-fixtures.ts';
import { capturedObservation, readCapture } from './captured-price.test-support.ts';
import { createRareJewelPricingStep } from './pricing-step.ts';
import { buildRareJewelSearchBody } from './search-body.ts';

const LEAGUE = CAPTURED_LEAGUE;
const NOW = '2026-12-31T12:00:00.000Z';
const SEARCH_ID = 'Ab3dE';
const SEARCH_URL = tradeSearchUrl(LEAGUE);

/** The triple of the two captures. */
const TRIPLE: RareJewelTrackedEntry = {
  kind: 'rare-jewel-3mod',
  ...CAPTURED_TRIPLE,
  split: '2P+1S',
  archetypeTags: ['caster'],
  status: 'active',
};
const KEY = rareJewelCanonicalKey(TRIPLE);

const DIVINE = rate('divine', 1, LEAGUE);
const CHAOS = rate('chaos', 0.05, LEAGUE);
const EXALTED = rate('exalted', 0.002, LEAGUE);
const RATES = [DIVINE, CHAOS, EXALTED];

const PUBLISHED: DatasetEntry = {
  entryKey: KEY,
  price: {
    state: 'priced',
    observation: {
      league: LEAGUE,
      observedAt: '2026-12-30T00:00:00.000Z',
      priceDivine: 2,
      sampleSize: 4,
      exchangeObservation: DIVINE,
    },
  },
  lastAttemptedAt: '2026-12-30T00:00:00.000Z',
  lastSearchId: 'old',
  lastSearchLeague: 'Standard',
};

interface Setup {
  readonly results: readonly string[];
  readonly searchId?: string;
  readonly search?: HttpResponse;
  readonly fetch?: HttpResponse;
  readonly rates?: readonly CurrencyRate[];
  readonly dataset?: readonly DatasetEntry[];
}

/** Without `fetch`, a fetch request has no fixture and fails the test. */
function setup({ results, searchId = SEARCH_ID, search, fetch, rates = RATES, dataset = [] }: Setup) {
  const http = createFakeHttpPort({
    [`POST ${SEARCH_URL}`]: search ?? ok({ id: searchId, result: results }),
    ...(fetch !== undefined && { [`GET ${tradeFetchUrl(results.slice(0, 10), searchId)}`]: fetch }),
  });
  const clock = createFakeClockPort(NOW);
  const step = createRareJewelPricingStep({
    client: createTradeClient({ http, clock, wait: () => Promise.resolve(), userAgent: 'test (x@y.test)' }),
    league: LEAGUE,
    rates,
    itemTypes: new Map(),
    dataset,
    clock,
  });
  return { http, run: () => step(TRIPLE) };
}

/** The whole stored entry, so a stored roll value or any other extra key fails the comparison. */
function storedEntry(price: DatasetEntry['price'], searchId = SEARCH_ID): DatasetEntry {
  return { entryKey: KEY, price, lastAttemptedAt: NOW, lastSearchId: searchId, lastSearchLeague: LEAGUE };
}

describe('createRareJewelPricingStep: the price', () => {
  it('E03-REQ-02, E03-REQ-03: prices the captured triple and stores no roll value', async () => {
    const answer = readCapture('search') as { id: string; result: string[] };
    const { run } = setup({ results: answer.result, searchId: answer.id, search: ok(answer), fetch: ok(readCapture('fetch')) });

    const { priceDivine, sampleSize, currencyId } = capturedObservation(RATES);

    const { entry } = await run();

    expect(entry).toStrictEqual(
      storedEntry(
        {
          state: 'priced',
          observation: {
            league: LEAGUE,
            observedAt: NOW,
            priceDivine: expect.closeTo(priceDivine, 6) as number,
            sampleSize,
            exchangeObservation: RATES.find((candidate) => candidate.currencyId === currencyId) ?? DIVINE,
          },
        },
        answer.id,
      ),
    );
    expect(DatasetEntrySchema.parse(entry)).toStrictEqual(entry);
  });

  it('E03-REQ-02, INV-6: prices the mean of the two cheapest in Divine from unsorted mixed currencies', async () => {
    const { run } = setup({
      results: ids(5),
      fetch: ok(listings([[1, 'divine'], [30, 'chaos'], [100, 'exalted'], [2, 'divine'], [8, 'chaos']])),
    });

    const { entry } = await run();

    // 100 exalted is 0.2 and 8 chaos is 0.4.
    expect(entry?.price).toStrictEqual({
      state: 'priced',
      observation: { league: LEAGUE, observedAt: NOW, priceDivine: 0.3, sampleSize: 5, exchangeObservation: EXALTED },
    });
  });

  it('E03-REQ-02: counts a listing with no rate as 0 and names its currency', async () => {
    const { run } = setup({ results: ids(3), fetch: ok(listings([[1, 'divine'], [8, 'chaos'], [3, 'regal']])) });

    const result = await run();

    expect(result.entry?.price).toStrictEqual({
      state: 'priced',
      observation: { league: LEAGUE, observedAt: NOW, priceDivine: 0.2, sampleSize: 3, exchangeObservation: CHAOS },
    });
    expect(result).toMatchObject({
      records: [{ kind: 'unrated-listing-currency', currencyId: 'regal', league: LEAGUE, listingsCountedAsZero: 1 }],
    });
  });
});

describe('createRareJewelPricingStep: the requests', () => {
  it('E03-REQ-02, INV-3: sends one AD-48 search and one fetch of the first 10 of 49 results', async () => {
    const results = ids(49);
    const { http, run } = setup({ results, fetch: ok(listings([[1, 'divine']])) });

    await run();

    expect(http.requests.map(({ method, url }) => `${method} ${url}`)).toEqual([
      `POST ${SEARCH_URL}`,
      `GET ${tradeFetchUrl(results.slice(0, 10), SEARCH_ID)}`,
    ]);
    expect(http.requests[0]?.body).toBe(JSON.stringify(buildRareJewelSearchBody(TRIPLE)));
  });
});

describe('createRareJewelPricingStep: no price', () => {
  it('E03-REQ-03, INV-8: an empty result is no-listings, without a fetch', async () => {
    const { http, run } = setup({ results: [], dataset: [PUBLISHED] });

    const { entry } = await run();

    expect(entry).toStrictEqual(storedEntry({ state: 'no-listings' }));
    expect(http.requests.map(({ method }) => method)).toEqual(['POST']);
  });

  it('E03-REQ-03, INV-8: no current divine rate is not-yet-synced with its reason', async () => {
    const { run } = setup({
      results: ids(1),
      fetch: ok(listings([[5, 'chaos']])),
      rates: [rate('divine', 1, 'Standard'), CHAOS],
      dataset: [PUBLISHED],
    });

    const { entry } = await run();

    expect(entry).toStrictEqual(storedEntry({ state: 'not-yet-synced', reason: 'no-exchange-rate' }));
  });

  it('E03-REQ-03: a refused search keeps the published price and search fields', async () => {
    const { run } = setup({ results: [], search: status(400), dataset: [PUBLISHED] });

    const error = await rejectionOf(run());

    expect(error).toBeInstanceOf(MalformedRequestError);
    expect(error).toMatchObject({ entryKey: KEY, requestKind: 'search', status: 400 });
    expect((error as MalformedRequestError).entry).toStrictEqual({ ...PUBLISHED, lastAttemptedAt: NOW });
  });

  it('E03-REQ-03: found jewels with no readable listing keep the published price and its date', async () => {
    const { run } = setup({ results: ids(1), fetch: ok({ result: [] }), dataset: [PUBLISHED] });

    const { entry } = await run();

    expect(entry).toStrictEqual(storedEntry(PUBLISHED.price));
  });

  it('E03-REQ-03: a failed fetch after a league change claims no empty search in the new league', async () => {
    const before: DatasetEntry = { ...PUBLISHED, price: { state: 'no-listings' } };
    const { run } = setup({ results: ids(1), fetch: status(503), dataset: [before] });

    const { entry } = await run();

    expect(entry).toStrictEqual(storedEntry({ state: 'not-yet-synced', reason: 'league-mismatch' }));
  });
});
