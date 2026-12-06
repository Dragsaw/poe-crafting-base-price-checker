/**
 * The condition filters a category's every search carries (AD-16): a hand-kept table keyed by `categoryId`.
 */

import type { StatFilter } from '@poe/core';

/** A condition is not a modifier reference, so AD-5's closed band does not bind it; 10 is the game maximum. */
export const CONDITION_FILTERS: ReadonlyMap<string, readonly StatFilter[]> = new Map([
  ['map.tablet', [{ id: 'pseudo.pseudo_number_of_uses_remaining', value: { min: 10 }, disabled: false }]],
]);

export function conditionFiltersOf(categoryId: string): readonly StatFilter[] {
  return CONDITION_FILTERS.get(categoryId) ?? [];
}
