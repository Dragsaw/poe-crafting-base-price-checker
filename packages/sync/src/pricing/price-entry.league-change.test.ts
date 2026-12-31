import type { DatasetEntry, HttpResponse, PriceState } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { MalformedRequestError, UnexpectedTradeResponseError } from './price-entry.ts';
import { ids, LEAGUE, NOW, ok, PREVIOUS, rate, SEARCH_ID, setup, status } from './price-entry.test-support.ts';
import type { Setup } from './price-entry.test-support.ts';

const EMPTY: PriceState = { state: 'no-listings' };
const MISMATCH: PriceState = { state: 'not-yet-synced', reason: 'league-mismatch' };

const observedIn = (league: string): PriceState => ({
  state: 'priced',
  observation: {
    league,
    observedAt: '2026-09-20T00:00:00.000Z',
    priceDivine: 2,
    sampleSize: 4,
    exchangeObservation: rate('divine', 1, league),
  },
});

/** The entry that the step leaves, returned or carried by its error. */
async function entryAfter(options: Setup): Promise<DatasetEntry | undefined> {
  try {
    const { entry } = await setup(options).run();
    return entry;
  } catch (error) {
    if (error instanceof MalformedRequestError || error instanceof UnexpectedTradeResponseError) {
      return error.entry;
    }
    throw error;
  }
}

const FETCH_FAILURES: readonly (readonly [string, Pick<Setup, 'fetch' | 'rejectFetch'>])[] = [
  ['a 429', { fetch: { status: 429, headers: { 'retry-after': '60' }, body: '' } }],
  ['a 502', { fetch: status(502) }],
  ['a timeout', { rejectFetch: true }],
  ['a 404', { fetch: status(404) }],
  ['a body with no result', { fetch: ok({}) }],
];

describe.each(FETCH_FAILURES)('createPricingStep: %s on the fetch', (_label, failure) => {
  const unknownLeague: DatasetEntry = { entryKey: PREVIOUS.entryKey, price: EMPTY, lastSearchId: 'old' };

  it.each([
    ['an empty search of another league', PREVIOUS],
    ['an empty search of no known league', unknownLeague],
  ])('turns %s into league-mismatch', async (_case, before) => {
    expect(await entryAfter({ results: ids(1), ...failure, dataset: [before] })).toStrictEqual({
      ...before,
      price: MISMATCH,
      lastAttemptedAt: NOW,
      lastSearchId: SEARCH_ID,
      lastSearchLeague: LEAGUE,
    });
  });

  it.each([
    ['an empty search of this league', EMPTY, LEAGUE],
    ['a price of this league', observedIn(LEAGUE), LEAGUE],
    ['a price that names another league', observedIn('Standard'), 'Standard'],
    ['an earlier league-mismatch', MISMATCH, 'Standard'],
    ['an unresolvable state', { state: 'unresolvable' }, 'Standard'],
    ['a missing exchange rate', { state: 'not-yet-synced', reason: 'no-exchange-rate' }, 'Standard'],
    ['a price with no known search league', observedIn('Standard'), undefined],
  ] as const)('keeps %s', async (_case, price, lastSearchLeague) => {
    const before: DatasetEntry = { ...unknownLeague, price, ...(lastSearchLeague !== undefined && { lastSearchLeague }) };
    expect(await entryAfter({ results: ids(1), ...failure, dataset: [before] })).toStrictEqual({
      ...before,
      lastAttemptedAt: NOW,
      lastSearchId: SEARCH_ID,
      lastSearchLeague: LEAGUE,
    });
  });
});

it.each<readonly [string, HttpResponse]>([
  ['a 503', status(503)],
  ['a 400', status(400)],
])('%s on the search keeps an empty search of another league with its league', async (_label, search) => {
  expect(await entryAfter({ search, dataset: [PREVIOUS] })).toStrictEqual({ ...PREVIOUS, lastAttemptedAt: NOW });
});
