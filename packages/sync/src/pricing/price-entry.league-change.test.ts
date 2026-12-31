import type { DatasetEntry, HttpResponse, PriceState } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { JSON_NULL } from '../test-support/json-null.ts';
import { MalformedRequestError, UnexpectedTradeResponseError } from './price-entry.ts';
import { ids, LEAGUE, listings, NOW, ok, PREVIOUS, rate, SEARCH_ID, setup, status } from './price-entry.test-support.ts';
import type { Setup } from './price-entry.test-support.ts';

const EMPTY: PriceState = { state: 'no-listings' };
const MISMATCH: PriceState = { state: 'not-yet-synced', reason: 'league-mismatch' };
const NEVER_SYNCED: PriceState = { state: 'not-yet-synced', reason: 'never-synced' };
const NO_RATE: PriceState = { state: 'not-yet-synced', reason: 'no-exchange-rate' };
const UNRESOLVABLE: PriceState = { state: 'unresolvable' };

const observedIn = (league: string, priceDivine = 2): PriceState => ({
  state: 'priced',
  observation: {
    league,
    observedAt: '2026-09-20T00:00:00.000Z',
    priceDivine,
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
    ['an empty search of another league', PREVIOUS, MISMATCH],
    ['an empty search of no known league', unknownLeague, MISMATCH],
    ['an empty search of this league', { ...unknownLeague, lastSearchLeague: LEAGUE }, NEVER_SYNCED],
    ['an unresolvable state', { ...PREVIOUS, price: UNRESOLVABLE }, NEVER_SYNCED],
    ['an unresolvable state of this league', { ...PREVIOUS, price: UNRESOLVABLE, lastSearchLeague: LEAGUE }, NEVER_SYNCED],
  ])('replaces %s', async (_case, before, price) => {
    expect(await entryAfter({ results: ids(1), ...failure, dataset: [before] })).toStrictEqual({
      ...before,
      price,
      lastAttemptedAt: NOW,
      lastSearchId: SEARCH_ID,
      lastSearchLeague: LEAGUE,
    });
  });

  it.each([
    ['a price of this league', observedIn(LEAGUE), LEAGUE],
    ['a price that names another league', observedIn('Standard'), 'Standard'],
    ['an earlier league-mismatch', MISMATCH, 'Standard'],
    ['a missing exchange rate', NO_RATE, 'Standard'],
    ['a missing exchange rate of this league', NO_RATE, LEAGUE],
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

it.each<readonly [string, PriceState, string, PriceState]>([
  ['keeps a price of this league with its date', observedIn(LEAGUE), LEAGUE, observedIn(LEAGUE)],
  ['keeps a price of another league with its date', observedIn('Standard'), 'Standard', observedIn('Standard')],
  ['keeps a league-mismatch', MISMATCH, 'Standard', MISMATCH],
  ['replaces an empty search of this league', EMPTY, LEAGUE, NEVER_SYNCED],
  ['replaces an empty search of another league', EMPTY, 'Standard', MISMATCH],
  ['replaces an unresolvable state', UNRESOLVABLE, LEAGUE, NEVER_SYNCED],
  ['replaces a missing exchange rate', NO_RATE, LEAGUE, NEVER_SYNCED],
])('a search that finds items with no readable listing %s', async (_case, price, lastSearchLeague, expected) => {
  const before: DatasetEntry = { entryKey: PREVIOUS.entryKey, price, lastSearchId: 'old', lastSearchLeague };
  const unreadable = ok({ result: [JSON_NULL, { id: 'id1', listing: { price: { amount: 0, currency: 'divine' } } }] });
  const other: DatasetEntry = { entryKey: 'another entry', price: observedIn(LEAGUE, 99), lastSearchLeague: LEAGUE };
  expect(await setup({ results: ids(2), fetch: unreadable, dataset: [other, before] }).run()).toMatchObject({
    kind: 'completed',
    hasNoReadableListing: true,
    entry: { price: expected, lastAttemptedAt: NOW, lastSearchId: SEARCH_ID, lastSearchLeague: LEAGUE },
  });
});

it.each<readonly [string, HttpResponse]>([
  ['a 503', status(503)],
  ['a 400', status(400)],
])('%s on the search keeps an empty search of another league with its league', async (_label, search) => {
  expect(await entryAfter({ search, dataset: [PREVIOUS] })).toStrictEqual({ ...PREVIOUS, lastAttemptedAt: NOW });
});

describe('createPricingStep: an answer with no price of this league', () => {
  const ANSWERS = [
    ['an empty search', { results: [] }],
    ['listings without a divine rate', { results: ids(1), fetch: ok(listings([[1, 'divine']])), rates: [rate('divine', 1, 'Standard')] }],
  ] as const;
  const STATE_AFTER = { 'an empty search': EMPTY, 'listings without a divine rate': NO_RATE } as const;
  const marked: DatasetEntry = { entryKey: PREVIOUS.entryKey, price: observedIn('Standard'), lastSearchId: 'old', lastSearchLeague: LEAGUE, lastSearchEmpty: true };
  const searched = { entryKey: PREVIOUS.entryKey, lastAttemptedAt: NOW, lastSearchId: SEARCH_ID, lastSearchLeague: LEAGUE };

  it.each(ANSWERS)('%s keeps a price of another league while the page shows it', async (label, answer) => {
    expect(await entryAfter({ ...answer, keepsOtherLeaguePrices: true, dataset: [marked] })).toStrictEqual({
      ...searched,
      price: marked.price,
      ...(label === 'an empty search' && { lastSearchEmpty: true }),
    });
  });

  it.each(ANSWERS.flatMap(([label, answer]) => [
    [label, 'a price of this league', { ...answer, keepsOtherLeaguePrices: true }, observedIn(LEAGUE)],
    [label, 'an empty search of another league', { ...answer, keepsOtherLeaguePrices: true }, EMPTY],
    [label, 'a price that the page no longer shows', { ...answer, keepsOtherLeaguePrices: false }, observedIn('Standard')],
    [label, 'a price of another league by default', answer, observedIn('Standard')],
  ] as const))('%s replaces %s', async (label, _case, options, price) => {
    expect(await entryAfter({ ...options, dataset: [{ ...marked, price }] })).toStrictEqual({ ...searched, price: STATE_AFTER[label] });
  });

  it('a first price replaces the old one and its mark', async () => {
    const { price, ...rest } = (await entryAfter({ results: ids(1), fetch: ok(listings([[1, 'divine']])), keepsOtherLeaguePrices: true, dataset: [marked] })) ?? {};
    expect(price).toMatchObject({ state: 'priced', observation: { league: LEAGUE, priceDivine: 1 } });
    expect(rest).toStrictEqual(searched);
  });

  it('an unanswered search keeps the mark of the last answered one', async () => {
    expect(await entryAfter({ search: status(503), keepsOtherLeaguePrices: true, dataset: [marked] })).toStrictEqual({ ...marked, lastAttemptedAt: NOW });
  });
});
