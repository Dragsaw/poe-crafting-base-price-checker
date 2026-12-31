import { compareByCodeUnit } from '../canonical-key.ts';
import type { RareJewelTrackedEntry } from './tracked-file.ts';

/**
 * The canonical key of a jewel triple (AD-47); tags, split and status are labels outside it.
 * The first element names the search behind a price, not the `kind` of the entry, so no earlier result is found (INV-23).
 */
export function rareJewelCanonicalKey({ jewelType, statIds }: { readonly jewelType: RareJewelTrackedEntry['jewelType']; readonly statIds: readonly string[] }): string {
  return JSON.stringify(['rare-jewel-min3', jewelType, ...statIds.toSorted(compareByCodeUnit)]);
}
