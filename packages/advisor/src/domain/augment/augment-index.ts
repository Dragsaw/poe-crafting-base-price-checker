import type { CraftRecipe, ItemClass, ModifierWeight, SettingsLine, WeightsClassPools } from '@poe/contracts';
import { counts, isUsefulTransmute } from '@poe/core';
import type { CombinationInput, Slot } from '@poe/core';

import type { LocalData } from '../local-data.ts';
import { type AdvisorIndices, classKey } from '../sell-index.ts';

type AugmentSettings = Pick<SettingsLine, 'threshold' | 'recipeId' | 'craftingItemLevel'>;

/** Built on the first tap after a swap or a settings change (AD-39); a later tap fills at most one memo key (INV-7). */
export interface AugmentIndex {
  readonly recipe: Pick<CraftRecipe, 'modifierLevelMin'>;
  /** Keyed by `classKey`: the crafted Combinations that count under the Crafting Item Level cap (INV-11, OQ-31). */
  readonly counting: ReadonlyMap<string, readonly CombinationInput[]>;
  /** The useful-transmute memo, keyed by class, item level, slot and tier index. */
  readonly useful: ReadonlyMap<string, boolean>;
}

interface HeldIndex extends AugmentIndex {
  readonly settings: AugmentSettings;
  readonly useful: Map<string, boolean>;
}

const memo = new WeakMap<LocalData<AdvisorIndices>, HeldIndex>();

function isSameSettings(a: AugmentSettings, b: AugmentSettings): boolean {
  return a.threshold === b.threshold && a.recipeId === b.recipeId && a.craftingItemLevel === b.craftingItemLevel;
}

function heldIndexOf(localData: LocalData<AdvisorIndices>, settings: AugmentSettings): HeldIndex {
  const held = memo.get(localData);
  if (held !== undefined && isSameSettings(held.settings, settings)) {
    return held;
  }
  const recipe = localData.set.recipes.recipes.find((candidate) => candidate.id === settings.recipeId);
  if (recipe === undefined) {
    throw new Error(`recipe ${settings.recipeId} is not in recipes.json`);
  }
  const options = { activeLeague: localData.set.config.league, threshold: settings.threshold, craftingItemLevel: settings.craftingItemLevel };
  const counting = new Map(
    localData.indices.crafted
      .entries()
      .map(([key, entries]) => [key, entries.filter(({ entry, published }) => counts(entry, published, options).counts).map(({ entry }) => entry)] as const),
  );
  const made: HeldIndex = { settings: { ...settings }, recipe, counting, useful: new Map() };
  memo.set(localData, made);
  return made;
}

/** The augment index of one Local Data set under one Settings Line. */
export function augmentIndexOf(localData: LocalData<AdvisorIndices>, settings: AugmentSettings): AugmentIndex {
  return heldIndexOf(localData, settings);
}

export interface AugmentQuery {
  readonly itemClass: ItemClass;
  readonly pools: WeightsClassPools;
  readonly slot: Slot;
  /** The Matched Tier and its index in `pools[slot].entries`. */
  readonly matched: ModifierWeight;
  readonly index: number;
  /** The item's own item level. */
  readonly itemLevel: number;
}

/** INV-11: whether the Matched Tier is a useful transmute, from the memo or by one fill. */
export function isUsefulAugment(localData: LocalData<AdvisorIndices>, settings: AugmentSettings, query: AugmentQuery): boolean {
  const index = heldIndexOf(localData, settings);
  const key = classKey(query.itemClass);
  const memoKey = JSON.stringify([key, query.itemLevel, query.slot, query.index]);
  const known = index.useful.get(memoKey);
  if (known !== undefined) {
    return known;
  }
  const { pools, matched, slot, itemLevel } = query;
  const isUseful = isUsefulTransmute({ pools, matched, slot, itemLevel, recipe: index.recipe, counting: index.counting.get(key) ?? [] });
  index.useful.set(memoKey, isUseful);
  return isUseful;
}
