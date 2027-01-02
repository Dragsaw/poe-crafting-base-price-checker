import { defenceLettersOf } from '@poe/contracts';
import type { CraftedTrackedEntry, WeightsFile } from '@poe/contracts';

import { isJewelCategory } from '../craft-cost.ts';

/** `fansOut ∧ ¬discriminable`; the failure detail, else `undefined`. */
export function classDiscriminability(
  entry: Pick<CraftedTrackedEntry, 'categoryId' | 'className'>,
  weights: WeightsFile,
): string | undefined {
  const classes = Object.hasOwn(weights.bases, entry.categoryId) ? Object.keys(weights.bases[entry.categoryId] ?? {}) : [];
  if (classes.length <= 1) {
    return undefined;
  }
  if (defenceLettersOf(entry.className) !== undefined) {
    return undefined;
  }
  // The search names a plain class only when it is a jewel base type (GM-22); else it finds the siblings too (GM-58).
  if (isJewelCategory(entry.categoryId)) {
    return undefined;
  }
  const siblings = classes.filter((className) => className !== entry.className).length;
  return `className ${entry.className}, categoryId ${entry.categoryId}, ${String(siblings)} sibling ${siblings === 1 ? 'class' : 'classes'}: class not discriminable`;
}
