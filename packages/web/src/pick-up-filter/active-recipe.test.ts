import type { CraftedRankedRow, RawTrackedEntry } from '@poe/contracts';
import { classKeyOf, pickUpPurposes, type Ranking } from '@poe/core';
import { describe, expect, it } from 'vitest';

import { classRow } from './filter-text-support';
import { forRecipe } from '../list/active-ranking';
import { rawEntry } from '../test-support/list-fixtures';

type Unit = Pick<RawTrackedEntry, 'categoryId' | 'className'>;

const AMULETS: Unit = { categoryId: 'accessory.amulet', className: 'Amulets' };
const RINGS: Unit = { categoryId: 'accessory.ring', className: 'Rings' };
const BELTS: Unit = { categoryId: 'accessory.belt', className: 'Belts' };

const tracked = [rawEntry('Gold Amulet', 82, AMULETS), rawEntry('Coral Ring', 82, RINGS), rawEntry('Leather Belt', 82, BELTS)];

const row = (unit: Unit, recipeId: string, expectedValue = 2): CraftedRankedRow => ({
  ...classRow(unit.categoryId, unit.className, expectedValue, 82),
  recipeId,
});

const ranking: Ranking = {
  ordering: [row(AMULETS, 'greater'), row(RINGS, 'perfect'), row(BELTS, 'greater'), row(BELTS, 'perfect'), row(RINGS, 'greater', 0)],
  unpricedCrafted: [],
  belowThreshold: [],
  noListings: [],
  notYetSynced: [],
  unresolvable: [],
  unrankable: [],
  recipeless: [],
  uncostableRecipes: [],
  pricedInLeague: true,
};

function filterClasses(recipeId: string | undefined): Set<string> {
  const classOfBase = new Map(tracked.map((entry) => [entry.baseTypeId, classKeyOf(entry.categoryId, entry.className)]));
  return new Set(
    pickUpPurposes({ ranking, tracked, recipeId, craftingItemLevel: 82 })
      .filter((entry) => entry.purpose === 'check-rolls')
      .map((entry) => classOfBase.get(entry.baseTypeId) ?? entry.baseTypeId),
  );
}

/** The filter names a class only when its EV is above zero (FR-36), so the list side applies the same cut. */
function listClasses(recipeId: string, isWorthCrafting = false): Set<string> {
  const crafted = forRecipe(ranking, { id: recipeId, word: recipeId }).ordering.filter(
    (item): item is CraftedRankedRow => item.kind === 'crafted' && (!isWorthCrafting || (item.ev ?? 0) > 0),
  );
  return new Set(crafted.map((item) => item.classKey));
}

describe('ADV-13: the Pick-up Filter and the ranked list narrow to one recipe alike (FR-35)', () => {
  it.each(['greater', 'perfect'])('recipe %s: the filter names the worth-crafting classes the list keeps', (recipeId) => {
    expect(filterClasses(recipeId)).toEqual(listClasses(recipeId, true));
  });

  it('narrows, so the equality above is not vacuous', () => {
    const amulets = classKeyOf('accessory.amulet', 'Amulets');
    const rings = classKeyOf('accessory.ring', 'Rings');
    const belts = classKeyOf('accessory.belt', 'Belts');
    expect(listClasses('greater')).toEqual(new Set([amulets, belts, rings]));
    expect(filterClasses('greater')).toEqual(new Set([amulets, belts]));
    expect(listClasses('perfect')).toEqual(new Set([rings, belts]));
  });
});
