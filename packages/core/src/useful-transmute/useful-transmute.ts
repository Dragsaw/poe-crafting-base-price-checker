import type { CraftRecipe, ModifierWeight, WeightsClassPools } from '@poe/contracts';

import { eligible, isContaining, secondDraw } from '../probability.ts';
import type { CombinationInput, Slot } from '../probability.ts';

export interface UsefulTransmuteInput {
  readonly pools: WeightsClassPools;
  /** The Matched Tier: the first modifier, already on the item, a tier of `pools[slot]`. */
  readonly matched: ModifierWeight;
  readonly slot: Slot;
  /** The item's own item level. */
  readonly itemLevel: number;
  readonly recipe: Pick<CraftRecipe, 'modifierLevelMin'>;
  /** The counting Combinations of this class, built by the caller with `counts` under the cap (INV-13). */
  readonly counting: readonly CombinationInput[];
}

/** Whether the Matched Tier is a useful transmute (AD-39, FR-26): the floor applies to the augment's slot only. */
export function isUsefulTransmute({ pools, matched, slot, itemLevel, recipe, counting }: UsefulTransmuteInput): boolean {
  const other: Slot = slot === 'prefix' ? 'suffix' : 'prefix';
  const augments = secondDraw(matched, eligible(pools[other], itemLevel, recipe.modifierLevelMin));
  return counting.some(
    (combination) =>
      isContaining(combination[slot], matched, pools[slot]) &&
      augments.some((entry) => isContaining(combination[other], entry, pools[other])),
  );
}
