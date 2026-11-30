import { canonicalKey, compareCanonicalKeys } from '@poe/contracts';
import type { TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { chase, craftedRows, GREATER, poolsFile, priced, published, rankCrafted, SUFFIX_STAT, tierOf } from './test-support.ts';

const RARE = 'explicit.stat_rare';
const COMMON = 'explicit.stat_common';
const TWIN_A = 'explicit.stat_twin_a';
const TWIN_B = 'explicit.stat_twin_b';

/** Prefix shares: rare 1/16, common 8/16, each twin 2/16 (`chase` makes P the prefix share). */
const WEIGHTS = poolsFile([
  'weapon.bow',
  'Bows',
  [[tierOf(RARE, 1), tierOf(COMMON, 8), tierOf(TWIN_A, 2), tierOf(TWIN_B, 2), tierOf('explicit.stat_rest', 3)], [tierOf(SUFFIX_STAT, 10)]],
]);

function rowOf(prices: readonly (readonly [TrackedEntry, number])[]) {
  const result = rankCrafted({
    tracked: prices.map(([entry]) => entry),
    dataset: prices.map(([entry, price]) => published(entry, priced(price))),
    weights: WEIGHTS,
    recipes: [GREATER],
  });
  const [row] = craftedRows(result.ordering);
  if (row === undefined) {
    throw new Error('the fixture ranks one crafted row');
  }
  return row;
}

const key = canonicalKey;

describe('rank: summand and below-threshold order (FR-2, AD-17)', () => {
  const rare = chase('Bows', RARE);
  const common = chase('Bows', COMMON);
  const twinA = chase('Bows', TWIN_A);
  const twinB = chase('Bows', TWIN_B);

  it('orders summands by price, highest first, even against a larger contribution', () => {
    // rare: 100 × 1/16 = 6.25; common: 20 × 8/16 = 10, the larger contribution.
    const row = rowOf([
      [common, 20],
      [rare, 100],
    ]);
    expect(row.summands.map((summand) => summand.entryKey)).toEqual([key(rare), key(common)]);
    expect(row.summands[1]?.contribution).toBeGreaterThan(row.summands[0]?.contribution ?? 0);
  });

  it('breaks a price tie by contribution, then by canonical key', () => {
    const row = rowOf([
      [twinB, 5],
      [rare, 5],
      [twinA, 5],
      [common, 5],
    ]);
    const twins = [key(twinA), key(twinB)].toSorted(compareCanonicalKeys);
    expect(row.summands.map((summand) => summand.entryKey)).toEqual([key(common), ...twins, key(rare)]);
  });

  it('orders below-threshold lines by price, then contribution, then key, after every summand', () => {
    const row = rowOf([
      [rare, 0.2],
      [twinB, 0.1],
      [common, 0.1],
      [twinA, 30],
    ]);
    expect(row.summands.map((summand) => summand.entryKey)).toEqual([key(twinA)]);
    expect(row.combinations.map((combination) => combination.entryKey)).toEqual([key(rare), key(common), key(twinB)]);
  });
});
