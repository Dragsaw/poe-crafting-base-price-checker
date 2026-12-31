import { DatasetEntrySchema, PUBLISHED_MINIMUM_DIVINE } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { JSON_NULL } from '../test-support/json-null.ts';
import { ids, LEAGUE, listings, NOW, ok, rate, RATES, setup } from './price-entry.test-support.ts';

const CHAOS = rate('chaos', 0.0433);

describe('createPricingStep: chunk totals and the price floor', () => {
  it('counts each unrated listing of one currency in its record', async () => {
    const { run } = setup({
      results: ids(4),
      fetch: ok(listings([[1, 'regal'], [2, 'regal'], [3, 'vaal'], [5, 'chaos']])),
      rates: [...RATES, CHAOS],
    });

    const result = await run();

    expect(result.entry?.price).toEqual({
      state: 'priced',
      observation: { league: LEAGUE, observedAt: NOW, priceDivine: 0.0001, sampleSize: 4, exchangeObservation: rate('divine', 1) },
    });
    expect(result).toMatchObject({ records: [
      { kind: 'unrated-listing-currency', currencyId: 'regal', league: LEAGUE, listingsCountedAsZero: 2 },
      { kind: 'unrated-listing-currency', currencyId: 'vaal', league: LEAGUE, listingsCountedAsZero: 1 },
    ] });
  });

  it('carries the chunk running total of listings counted as 0, since a repeat record replaces the last', async () => {
    const { run } = setup({
      results: ids(3),
      fetch: ok(listings([[1, 'regal'], [2, 'regal'], [5, 'chaos']])),
      rates: [...RATES, CHAOS],
    });

    const first = await run();
    const second = await run();

    expect(first).toMatchObject({ records: [{ currencyId: 'regal', listingsCountedAsZero: 2 }] });
    expect(second).toMatchObject({ records: [{ currencyId: 'regal', listingsCountedAsZero: 4 }] });
  });

  it('publishes a positive price that rounds to 0 at 4dp as 0.0001, so the dataset stays writable', async () => {
    const tiny = rate('greater-orb-of-transmutation', 0.0000422);
    const { run } = setup({
      results: ids(1),
      fetch: ok(listings([[1, 'greater-orb-of-transmutation']])),
      rates: [...RATES, tiny],
    });

    const result = await run();

    expect(result.entry?.price).toMatchObject({ state: 'priced', observation: { priceDivine: 0.0001 } });
    expect(DatasetEntrySchema.parse(result.entry)).toEqual(result.entry);
  });
});

describe('createPricingStep: unrated listings at the edges', () => {
  it('no readable listing is never-synced even with rates of another league only', async () => {
    const { run } = setup({
      results: ids(2),
      fetch: ok({ result: [JSON_NULL, { id: 'id1', listing: { price: { amount: 0, currency: 'divine' } } }] }),
      rates: [rate('divine', 1, 'Standard')],
    });
    const result = await run();
    expect(result.entry?.price).toEqual({ state: 'not-yet-synced', reason: 'never-synced' });
    expect(result).not.toHaveProperty('records');
  });

  it('a currency rated only in another league counts as 0 while divine is current', async () => {
    const { run } = setup({
      results: ids(2),
      fetch: ok(listings([[1, 'exalted'], [2, 'chaos']])),
      rates: [rate('divine', 1), rate('exalted', 0.002, 'Standard'), CHAOS],
    });
    const result = await run();
    expect(result.entry?.price).toEqual({
      state: 'priced',
      observation: { league: LEAGUE, observedAt: NOW, priceDivine: 0.0433, sampleSize: 2, exchangeObservation: CHAOS },
    });
    expect(result).toMatchObject({ records: [
      { kind: 'unrated-listing-currency', currencyId: 'exalted', league: LEAGUE, listingsCountedAsZero: 1 },
    ] });
  });

  it('one unrated listing alone prices at the floor with divine’s rate', async () => {
    const { run } = setup({ results: ids(1), fetch: ok(listings([[3, 'regal']])) });
    const result = await run();
    expect(result.entry?.price).toEqual({
      state: 'priced',
      observation: { league: LEAGUE, observedAt: NOW, priceDivine: 0.0001, sampleSize: 1, exchangeObservation: rate('divine', 1) },
    });
  });

  it('two unrated listings price at the minimum that `core` hides in a jackpot (E04-REQ-10)', async () => {
    const { run } = setup({ results: ids(2), fetch: ok(listings([[1, 'regal'], [2, 'vaal']])) });
    const result = await run();
    expect(result.entry?.price).toMatchObject({ state: 'priced', observation: { priceDivine: PUBLISHED_MINIMUM_DIVINE } });
  });

  it('an unrated and a divine listing price at their mean with divine’s rate', async () => {
    const { run } = setup({ results: ids(2), fetch: ok(listings([[1, 'regal'], [1, 'divine']])) });
    const result = await run();
    expect(result.entry?.price).toEqual({
      state: 'priced',
      observation: { league: LEAGUE, observedAt: NOW, priceDivine: 0.5, sampleSize: 2, exchangeObservation: rate('divine', 1) },
    });
  });
});
