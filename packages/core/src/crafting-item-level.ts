/** The Crafting Item Levels on offer (FR-38): `rank`, its callers, `tracked:check` and `tracked:lookup tiers` read it. */
export const CRAFTING_ITEM_LEVELS = [79, 82] as const;

/** One offered Crafting Item Level (FR-38), the `L` that scopes every crafted EV (AD-17). */
export type CraftingItemLevel = (typeof CRAFTING_ITEM_LEVELS)[number];

/** The highest offered level. With no recipe floor the scoped pool only grows with the level, so a widest-level check's verdict there holds at every level; edge alignment's does not (AD-17). */
export const HIGHEST_CRAFTING_ITEM_LEVEL: CraftingItemLevel = Math.max(...CRAFTING_ITEM_LEVELS) as CraftingItemLevel;

/** The level is a cap: an entry whose floor is above it, crafted or raw, leaves every list and the filter (FR-38). */
export function withinCraftingItemLevel<T extends { readonly itemLevelMin: number }>(entries: readonly T[], level: CraftingItemLevel): T[] {
  return entries.filter((entry) => entry.itemLevelMin <= level);
}
