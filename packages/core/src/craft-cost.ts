import type { CraftRecipe, CurrencyRate } from '@poe/contracts';

/**
 * The Craft Cost of one recipe (AD-20, FR-26): an unrated currency is uncostable, never `0`.
 */
export type CraftCostResult =
  | {
      readonly ok: true;
      readonly divine: number;
      /** The first line's cost: the transmute every attempt pays (AD-17). The rest is the augment. */
      readonly transmute: number;
      /**
       * The `asOf` of each rate used, in recipe order; not a timestamp input of the row (AD-10).
       */
      readonly asOf: readonly string[];
    }
  | { readonly ok: false; readonly reason: { readonly kind: 'uncostable'; readonly currencyId: string } };

export function craftCost(
  recipe: Pick<CraftRecipe, 'currencies'>,
  rates: readonly CurrencyRate[],
  league: string,
): CraftCostResult {
  let divine = 0;
  let transmute = 0;
  const asOf: string[] = [];
  for (const [index, line] of recipe.currencies.entries()) {
    const rate = rates.find((candidate) => candidate.currencyId === line.currencyId && candidate.league === league);
    if (rate === undefined) {
      return { ok: false, reason: { kind: 'uncostable', currencyId: line.currencyId } };
    }
    divine += line.quantity * rate.rate;
    if (index === 0) {
      transmute = divine;
    }
    asOf.push(rate.asOf);
  }
  return { ok: true, divine, transmute, asOf };
}

/** A jewel's Craft Cost is `0` under every costable recipe (FR-26). */
export const isJewelCategory = (categoryId: string): boolean => categoryId === 'jewel';

export const JEWEL_CRAFT_COST: CraftCostResult = { ok: true, divine: 0, transmute: 0, asOf: [] };

/** The stop-early cost of one attempt: the transmute, and the augment on a useful first draw only (AD-17, FR-26). */
export function expectedCraftCost(cost: Extract<CraftCostResult, { ok: true }>, usefulShare: number): number {
  return cost.transmute + usefulShare * (cost.divine - cost.transmute);
}
