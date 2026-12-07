import type { CraftRecipe, ItemClass, ModifierWeight, SettingsLine, WeightsClassPools } from '@poe/contracts';
import { counts, isUsefulTransmute } from '@poe/core';
import type { CombinationInput, Slot } from '@poe/core';

import type { LocalData } from '../local-data.ts';
import { type AdvisorIndices, classKey } from '../sell-index.ts';

type AugmentSettings = Pick<SettingsLine, 'threshold' | 'recipeId' | 'craftingItemLevel'>;

/** A one-modifier tap's Verdict, or *other league* when only another league's price would make it augment (OQ-45). */
export type AugmentOutcome = 'augment' | 'vendor' | 'other-league';

/** Built on the first tap after a swap or a settings change (AD-39); a later tap fills at most one memo key (INV-7). */
export interface AugmentIndex {
  readonly recipe: Pick<CraftRecipe, 'modifierLevelMin'>;
  /** Keyed by `classKey`: the crafted Combinations that count under the Crafting Item Level cap (INV-11, OQ-31). */
  readonly counting: ReadonlyMap<string, readonly CombinationInput[]>;
  /** Keyed by `classKey`: the crafted Combinations that `counts` excludes only for another league's price (AD-40). */
  readonly otherLeague: ReadonlyMap<string, readonly CombinationInput[]>;
  /** The outcome memo, keyed by class, item level, slot and tier index. */
  readonly outcomes: ReadonlyMap<string, AugmentOutcome>;
}

interface HeldIndex extends AugmentIndex {
  readonly settings: AugmentSettings;
  readonly outcomes: Map<string, AugmentOutcome>;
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
  const counting = new Map<string, CombinationInput[]>();
  const otherLeague = new Map<string, CombinationInput[]>();
  for (const [key, entries] of localData.indices.crafted) {
    const ofClass = { counting: [] as CombinationInput[], otherLeague: [] as CombinationInput[] };
    for (const { entry, published } of entries) {
      const result = counts(entry, published, options);
      if (result.counts) {
        ofClass.counting.push(entry);
      } else if (result.reason === 'other-league') {
        ofClass.otherLeague.push(entry);
      }
    }
    counting.set(key, ofClass.counting);
    otherLeague.set(key, ofClass.otherLeague);
  }
  const made: HeldIndex = { settings: { ...settings }, recipe, counting, otherLeague, outcomes: new Map() };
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

/**
 * INV-11 and OQ-45: the Matched Tier's outcome, from the memo or by at most two fills. A fill over
 * `otherLeague` alone stands for the union because `isUsefulTransmute` is an any-of over Combinations.
 */
export function augmentOutcomeOf(localData: LocalData<AdvisorIndices>, settings: AugmentSettings, query: AugmentQuery): AugmentOutcome {
  const index = heldIndexOf(localData, settings);
  const key = classKey(query.itemClass);
  const memoKey = JSON.stringify([key, query.itemLevel, query.slot, query.index]);
  const known = index.outcomes.get(memoKey);
  if (known !== undefined) {
    return known;
  }
  const { pools, matched, slot, itemLevel } = query;
  const isUsefulOver = (counting: readonly CombinationInput[]): boolean =>
    isUsefulTransmute({ pools, matched, slot, itemLevel, recipe: index.recipe, counting });
  const otherLeague = index.otherLeague.get(key) ?? [];
  let outcome: AugmentOutcome = 'vendor';
  if (isUsefulOver(index.counting.get(key) ?? [])) {
    outcome = 'augment';
  } else if (otherLeague.length > 0 && isUsefulOver(otherLeague)) {
    outcome = 'other-league';
  }
  index.outcomes.set(memoKey, outcome);
  return outcome;
}
