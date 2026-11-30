import { RankedRowSchema } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import {
  BOWS_POOLS,
  chase,
  craftedRows,
  FILLER,
  GREATER,
  greaterCostAt,
  GREATER_TRANSMUTE,
  poolsFile,
  priced,
  published,
  rankCrafted,
  RATES,
  SUFFIX_STAT,
  TARGET,
  tierOf,
} from './test-support.ts';
import type { Pools } from './test-support.ts';

// Under GREATER the Bows pools draw from 100 prefix and 10 suffix weight: the target 10, the filler 10, the suffix 10.
const target = chase('Bows');
const filler = chase('Bows', FILLER);

describe('rank: the stop-early Craft Cost (FR-26, AD-17)', () => {
  it('buys the augment on the union of the summands’ useful first draws: a shared suffix counts once', () => {
    const [row] = craftedRows(
      rankCrafted({ tracked: [target, filler], dataset: [published(target, priced(2)), published(filler, priced(4))], recipes: [GREATER] }).ordering,
    );
    expect(row?.craftCost).toBeCloseTo(0.01 + (30 / 110) * 0.02, 12);
    expect(row?.ev).toBeCloseTo(0.1 * 2 + 0.1 * 4 - (0.01 + (30 / 110) * 0.02), 12);
    expect(RankedRowSchema.parse(row)).toEqual(row);
  });

  it('buys no augment toward a Combination priced below the threshold', () => {
    const [row] = craftedRows(
      rankCrafted({ tracked: [target, filler], dataset: [published(target, priced(2)), published(filler, priced(0.1))], recipes: [GREATER] }).ordering,
    );
    expect(row?.craftCost).toBeCloseTo(greaterCostAt(20 / 110), 12);
  });

  it('with no useful first draw costs the transmute alone, and its EV is at most 0', () => {
    const [row] = craftedRows(
      rankCrafted({ tracked: [target], dataset: [published(target, { state: 'no-listings' })], recipes: [GREATER] }).unpricedCrafted,
    );
    const [belowRow] = craftedRows(rankCrafted({ tracked: [target], dataset: [published(target, priced(0.1))], recipes: [GREATER] }).ordering);
    for (const candidate of [row, belowRow]) {
      expect(candidate?.craftCost).toBe(GREATER_TRANSMUTE);
      expect(candidate?.ev).toBe(-GREATER_TRANSMUTE);
    }
  });

  it('leaves the pair unrankable when a contained first draw leaves the augment nothing', () => {
    const exhausted: Pools = [
      [{ ...tierOf(TARGET, 10, 75), addsTags: ['b'] }, ...BOWS_POOLS[0].slice(1)],
      [{ ...tierOf(SUFFIX_STAT, 10, 80), blockedByTags: ['b'] }],
    ];
    const result = rankCrafted({
      tracked: [target],
      dataset: [published(target, priced(2))],
      recipes: [GREATER],
      weights: poolsFile(['weapon.bow', 'Bows', exhausted]),
    });
    expect(craftedRows(result.ordering)).toEqual([]);
    expect(result.unrankable).toEqual([{ categoryId: 'weapon.bow', className: 'Bows', recipeId: 'greater', reason: 'augment exhausted' }]);
  });

  it('charges no augment for an uncontained first draw that leaves the augment nothing', () => {
    const blocking: Pools = [
      [...BOWS_POOLS[0].slice(0, 2), { ...tierOf('explicit.stat_low', 80, 1, 'low'), addsTags: ['b'] }],
      [{ ...tierOf(SUFFIX_STAT, 10, 80), blockedByTags: ['b'] }],
    ];
    const [row] = craftedRows(
      rankCrafted({
        tracked: [target],
        dataset: [published(target, priced(2))],
        recipes: [GREATER],
        weights: poolsFile(['weapon.bow', 'Bows', blocking]),
      }).ordering,
    );
    expect(row?.craftCost).toBeCloseTo(greaterCostAt(20 / 110), 12);
  });

  it('an uncostable recipe has no expected cost and no EV', () => {
    const [row] = craftedRows(
      rankCrafted({ tracked: [target], dataset: [published(target, priced(2))], recipes: [GREATER], currencyRates: RATES.slice(0, 1) }).ordering,
    );
    expect(row?.craftCost).toEqual({ kind: 'uncostable', currencyId: 'greater-orb-of-augmentation' });
    expect(row?.ev).toBeNull();
  });
});
