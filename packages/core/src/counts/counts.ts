import type { DatasetEntry, PriceObservation, PriceState, TrackedEntry } from '@poe/contracts';

import { type CraftingItemLevel, isWithinCraftingItemLevel } from '../crafting-item-level.ts';
import { resolvedPrice } from '../price-trust.ts';

/** A Price State with no active-league price behind it. */
export type UnpricedState = Exclude<PriceState, { readonly state: 'priced' }>;

export type StructuralCounting =
  | { readonly counts: true }
  | { readonly counts: false; readonly reason: 'pruned' | 'over-cap' };

export type PriceCounting =
  | { readonly counts: true; readonly observation: PriceObservation }
  | { readonly counts: false; readonly reason: 'other-league' | 'no-price'; readonly price: UnpricedState }
  | { readonly counts: false; readonly reason: 'under-threshold'; readonly observation: PriceObservation };

/** Whether a Combination counts (FR-1, FR-15, FR-31, FR-38), and the first reason it does not (AD-39). */
export type Counting = Exclude<StructuralCounting, { readonly counts: true }> | PriceCounting;

export type CountingReason = Extract<Counting, { readonly counts: false }>['reason'];

export interface StructuralOptions {
  /** FR-38's cap; absent, the step applies no cap (OQ-32). */
  readonly craftingItemLevel?: CraftingItemLevel;
}

export interface PriceOptions {
  readonly activeLeague: string;
  /** The Payout Threshold in divine (FR-7); a price at it counts. */
  readonly threshold: number;
}

export type CountsOptions = StructuralOptions & PriceOptions;

const STRUCTURALLY_COUNTS: StructuralCounting = { counts: true };

/** The step `rank` applies before it groups classes: pruned, then the optional cap. */
export function structuralCounting(
  entry: Pick<TrackedEntry, 'status' | 'itemLevelMin'>,
  { craftingItemLevel }: StructuralOptions = {},
): StructuralCounting {
  if (entry.status === 'pruned') {
    return { counts: false, reason: 'pruned' };
  }
  const isOverCap = craftingItemLevel !== undefined && !isWithinCraftingItemLevel(entry, craftingItemLevel);
  return isOverCap ? { counts: false, reason: 'over-cap' } : STRUCTURALLY_COUNTS;
}

/** The per-entry price step over the caller's own dataset lookup; a stored `not-yet-synced` is `no-price` (OQ-45). */
export function priceCounting(published: DatasetEntry | undefined, { activeLeague, threshold }: PriceOptions): PriceCounting {
  const price = resolvedPrice(published, activeLeague);
  if (price.state === 'priced') {
    const { observation } = price;
    return observation.priceDivine >= threshold
      ? { counts: true, observation }
      : { counts: false, reason: 'under-threshold', observation };
  }
  const isOtherLeague =
    published?.price.state === 'priced' && price.state === 'not-yet-synced' && price.reason === 'league-mismatch';
  return { counts: false, reason: isOtherLeague ? 'other-league' : 'no-price', price };
}

/** The one "counts" predicate (AD-39, INV-13): the structural step, then the price step. */
export function counts(entry: Pick<TrackedEntry, 'status' | 'itemLevelMin'>, published: DatasetEntry | undefined, options: CountsOptions): Counting {
  const structural = structuralCounting(entry, options);
  return structural.counts ? priceCounting(published, options) : structural;
}
