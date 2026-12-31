import { compareByCodeUnit } from '../canonical-key.ts';
import type { RareJewelTrackedEntry } from './tracked-file.ts';

/** The canonical key of a jewel triple (AD-47); tags, split and status are labels outside it. */
export function rareJewelCanonicalKey({ jewelType, statIds }: { readonly jewelType: RareJewelTrackedEntry['jewelType']; readonly statIds: readonly string[] }): string {
  return JSON.stringify(['rare-jewel-3mod', jewelType, ...statIds.toSorted(compareByCodeUnit)]);
}
