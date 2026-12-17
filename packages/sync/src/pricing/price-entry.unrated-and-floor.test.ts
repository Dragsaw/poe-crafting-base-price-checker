import { DatasetEntrySchema } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { ids, listings, ok, rate, RATES, setup } from './price-entry.test-support.ts';

const CHAOS = rate('chaos', 0.0433);

describe('createPricingStep: chunk totals and the price floor', () => {
  it('carries the chunk running total of skipped listings, since a repeat record replaces the last', async () => {
    const { run } = setup({
      results: ids(3),
      fetch: ok(listings([[1, 'regal'], [2, 'regal'], [5, 'chaos']])),
      rates: [...RATES, CHAOS],
    });

    const first = await run();
    const second = await run();

    expect(first).toMatchObject({ records: [{ currencyId: 'regal', skippedListings: 2 }] });
    expect(second).toMatchObject({ records: [{ currencyId: 'regal', skippedListings: 4 }] });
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
