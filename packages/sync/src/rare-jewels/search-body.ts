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
      stats: [{ type: 'and', filters: triple }],
      filters: {
        type_filters: { filters: { category: { option: 'jewel' }, rarity: { option: 'rare' } } },
        misc_filters: { filters: { corrupted: { option: 'false' } } },
      },
    },
    sort: { price: 'asc' },
  };
}
