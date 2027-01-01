import type { CraftBoardRow } from '@poe/core';

import { TRADE_SEARCH_ROOT } from '../../list/trade-link';

/** The address that opens a search for the magic jewels of a row (AD-54, GM-88). */
export function magicSearchHref({ jewelType, statIds }: Pick<CraftBoardRow, 'jewelType' | 'statIds'>, league: string): string {
  const body = {
    query: {
      status: { option: 'securable' },
      type: jewelType,
      stats: [{ type: 'and', filters: statIds.map((id) => ({ id, value: {}, disabled: false })) }],
      filters: {
        type_filters: { filters: { category: { option: 'jewel' }, rarity: { option: 'magic' } } },
        misc_filters: { filters: { corrupted: { option: 'false' } } },
      },
    },
    sort: { price: 'asc' },
  };
  return `${TRADE_SEARCH_ROOT}/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify(body))}`;
}
