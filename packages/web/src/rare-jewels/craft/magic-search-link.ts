import type { CraftBoardRow } from '@poe/core';

import { TRADE_SEARCH_ROOT } from '../../list/trade-link';

/** `# Empty Modifiers`: a magic jewel with one empty slot holds one modifier, as the chance of a single modifier assumes (GM-90). */
const ONE_SLOT_EMPTY = { id: 'pseudo.pseudo_number_of_empty_affix_mods', value: { min: 1 }, disabled: false };

/** The address that opens a search for the magic jewels of a row (AD-54, GM-88). */
export function magicSearchHref({ jewelType, statIds }: Pick<CraftBoardRow, 'jewelType' | 'statIds'>, league: string): string {
  const modifiers = statIds.map((id) => ({ id, value: {}, disabled: false }));
  const body = {
    query: {
      status: { option: 'securable' },
      type: jewelType,
      stats: [{ type: 'and', filters: statIds.length === 1 ? [...modifiers, ONE_SLOT_EMPTY] : modifiers }],
      filters: {
        type_filters: { filters: { category: { option: 'jewel' }, rarity: { option: 'magic' } } },
        misc_filters: { filters: { corrupted: { option: 'false' } } },
      },
    },
    sort: { price: 'asc' },
  };
  return `${TRADE_SEARCH_ROOT}/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify(body))}`;
}
