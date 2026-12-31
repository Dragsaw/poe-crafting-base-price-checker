/** The search body of a rare-jewel triple (AD-48), pure and built before any request. */

import type { RareJewelTrackedEntry, RareJewelType } from '@poe/contracts';
import type { StatFilter } from '@poe/core';

export interface RareJewelSearchBody {
  readonly query: {
    readonly status: { readonly option: 'securable' };
    readonly type: RareJewelType;
    readonly stats: readonly [{ readonly type: 'and'; readonly filters: readonly StatFilter[] }];
    readonly filters: {
      readonly type_filters: {
        readonly filters: {
          readonly category: { readonly option: 'jewel' };
          readonly rarity: { readonly option: 'rare' };
        };
      };
      readonly misc_filters: { readonly filters: { readonly corrupted: { readonly option: 'false' } } };
    };
  };
  readonly sort: { readonly price: 'asc' };
}

/** Exported for the run-start check, so that the check and the body cannot name two stats (AD-46). */
export const EXACT_COUNT_STAT_ID = 'pseudo.pseudo_number_of_affix_mods';

/** Keeps a jewel with a fourth modifier out of the price (INV-5); measured on `Sapphire` only (GM-69, A-9). */
const EXACTLY_THREE_MODIFIERS: StatFilter = {
  id: EXACT_COUNT_STAT_ID,
  value: { min: 3, max: 3 },
  disabled: false,
};

// The key order is part of AD-48: the body goes through JSON.stringify.
export function buildRareJewelSearchBody({
  jewelType,
  statIds,
}: Pick<RareJewelTrackedEntry, 'jewelType' | 'statIds'>): RareJewelSearchBody {
  const triple = statIds.map((id): StatFilter => ({ id, value: {}, disabled: false }));
  return {
    query: {
      status: { option: 'securable' },
      type: jewelType,
      stats: [{ type: 'and', filters: [...triple, EXACTLY_THREE_MODIFIERS] }],
      filters: {
        type_filters: { filters: { category: { option: 'jewel' }, rarity: { option: 'rare' } } },
        misc_filters: { filters: { corrupted: { option: 'false' } } },
      },
    },
    sort: { price: 'asc' },
  };
}
