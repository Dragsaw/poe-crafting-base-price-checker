import { compareCanonicalKeys } from '@poe/contracts';
import type {
  CraftedCombination,
  CraftedRankedRow,
  CraftedSummand,
  CraftedTrackedEntry,
  CraftRecipe,
  DatasetEntry,
  ModifierWeight,
  NotCounted,
  WeightsClassPools,
} from '@poe/contracts';

import { type CraftCostResult, expectedCraftCost } from './craft-cost.ts';
import { classKeyOf } from './crafted-classes.ts';
import { priceCounting } from './counts/counts.ts';
import { craftedTrust, type CraftedTrustEntry, entryTrust } from './price-trust.ts';
import type { CraftingItemLevel } from './crafting-item-level.ts';
import { combinationSplit, type RecipeScope } from './probability.ts';
import { foldPair, oldestOf } from './provenance.ts';

/** Price descending, then contribution descending, then the entry's canonical key (FR-2, AD-17). */
function compareSummands(left: CraftedSummand, right: CraftedSummand): number {
  return (
    right.priceDivine - left.priceDivine ||
    right.contribution - left.contribution ||
    compareCanonicalKeys(left.entryKey, right.entryKey)
  );
}

interface CraftedRowOptions {
  readonly first: CraftedTrackedEntry;
  readonly recipe: CraftRecipe;
  /** The Crafting Item Level `L` every crafted EV of the pair is scoped to (FR-38, AD-17). */
  readonly itemLevel: CraftingItemLevel;
  readonly cost: CraftCostResult;
  readonly pools: WeightsClassPools;
  readonly keyed: readonly { readonly entry: CraftedTrackedEntry; readonly entryKey: string }[];
  readonly byKey: ReadonlyMap<string, DatasetEntry>;
  readonly activeLeague: string;
  readonly threshold: number;
  /** ISO-8601, the clock the verdict reads ages against (AD-10). */
  readonly now: string;
}

interface SummandScan {
  readonly summands: CraftedSummand[];
  readonly combinations: CraftedCombination[];
  /** Every entry of the pair that the recipe reaches, for the share rule of *Price trust*. */
  readonly trusted: CraftedTrustEntry[];
  readonly stamps: string[];
  /** The share of transmutes that can still complete a summand: the augment is bought on those only (AD-17). */
  readonly usefulShare: number;
}

const COMBINATION_GROUP = { current: 0, rough: 0, pending: 1, broken: 2 } as const;

/** Counted before not counted, then priced (current or rough) by price descending, pending, broken, then the entry's canonical key (FR-2, EXPERIENCE.md *The expansion*). */
export function compareCombinations(left: CraftedCombination, right: CraftedCombination): number {
  return (
    Number(left.notCounted !== undefined) - Number(right.notCounted !== undefined) ||
    COMBINATION_GROUP[left.trust.verdict] - COMBINATION_GROUP[right.trust.verdict] ||
    (right.priceDivine ?? 0) - (left.priceDivine ?? 0) ||
    compareCanonicalKeys(left.entryKey, right.entryKey)
  );
}

interface BelowThreshold {
  readonly combination: CraftedCombination & { readonly priceDivine: number };
  readonly contribution: number;
}

/** FR-2's order, as summands take it: price, then contribution, both descending, then the canonical key. */
function compareBelowThreshold(left: BelowThreshold, right: BelowThreshold): number {
  return (
    right.combination.priceDivine - left.combination.priceDivine ||
    right.contribution - left.contribution ||
    compareCanonicalKeys(left.combination.entryKey, right.combination.entryKey)
  );
}

/** A pair `core` cannot rank under one recipe, with the cause it observed (AD-17, FR-4). */
export interface PairFailure {
  readonly kind: 'pair-failure';
  readonly reason: 'pool empty' | 'augment exhausted';
}

interface FirstDrawSplit {
  readonly useful: readonly ModifierWeight[];
  readonly drawTotal: number;
}

/** The weight of the union of the summands' useful first draws over `T_P + T_S`; one tier counts once (AD-17). */
function usefulShareOf(splits: readonly FirstDrawSplit[]): number {
  const useful = new Set(splits.flatMap((split) => split.useful));
  const drawTotal = splits[0]?.drawTotal ?? 0;
  let weight = 0;
  for (const tier of useful) {
    weight += tier.weight;
  }
  return drawTotal === 0 ? 0 : weight / drawTotal;
}

const UNREACHED: NotCounted = { kind: 'unreached' };

/** An entry's probability at `L`, or why it does not count there (FR-26). `rank` drops every entry above `L` first (FR-38). */
function countedProbability(
  pools: WeightsClassPools,
  entry: CraftedTrackedEntry,
  scope: RecipeScope,
): PairFailure | (FirstDrawSplit & { readonly p: number }) | { readonly notCounted: NotCounted } {
  const probability = combinationSplit(pools, entry, scope);
  if (!probability.ok && probability.reason.kind !== 'empty-contained') {
    return { kind: 'pair-failure', reason: probability.reason.kind === 'augment-exhausted' ? 'augment exhausted' : 'pool empty' };
  }
  // Exactly `recipeReach` false, read off the same result.
  return probability.ok && probability.p > 0 ? probability : { notCounted: UNREACHED };
}

/** An entry that does not count at `L` is not a summand and stays out of the trust sums (AD-17, FR-26, FR-38). */
function scanSummands({ recipe, itemLevel, pools, keyed, byKey, activeLeague, threshold, now }: CraftedRowOptions): SummandScan | PairFailure {
  const summands: CraftedSummand[] = [];
  const combinations: CraftedCombination[] = [];
  const trusted: CraftedTrustEntry[] = [];
  // Summands only: the rates' asOf is not a timestamp input (AD-10).
  const stamps: string[] = [];
  const splits: FirstDrawSplit[] = [];
  // Counted and priced, so they sort ahead of every other combination.
  const belowThreshold: BelowThreshold[] = [];
  for (const { entry, entryKey } of keyed) {
    const counted = countedProbability(pools, entry, { itemLevel, modifierLevelMin: recipe.modifierLevelMin });
    if ('kind' in counted) {
      return counted;
    }
    const published = byKey.get(entryKey);
    const trust = entryTrust(entry, published, activeLeague, now);
    if ('notCounted' in counted) {
      combinations.push({ entryKey, trust, notCounted: counted.notCounted });
      continue;
    }
    const counting = priceCounting(published, { activeLeague, threshold });
    if ('price' in counting) {
      trusted.push({ trust });
      combinations.push({ entryKey, trust });
      continue;
    }
    const { priceDivine, observedAt } = counting.observation;
    const contribution = counted.p * priceDivine;
    trusted.push({ trust, gross: contribution });
    if (!counting.counts) {
      belowThreshold.push({ combination: { entryKey, trust, priceDivine }, contribution });
      continue;
    }
    stamps.push(observedAt);
    splits.push(counted);
    summands.push({ entryKey, probability: counted.p, priceDivine, contribution, trust });
  }
  return {
    summands,
    combinations: [...belowThreshold.toSorted(compareBelowThreshold).map(({ combination }) => combination), ...combinations.toSorted(compareCombinations)],
    trusted,
    stamps,
    usefulShare: usefulShareOf(splits),
  };
}

/** The lowest floor among the class's non-pruned crafted entries: the jewel-kind floor of FR-36. */
export function lowestFloorOf(keyed: readonly { readonly entry: CraftedTrackedEntry }[]): number {
  return Math.min(...keyed.map(({ entry }) => entry.itemLevelMin));
}

/** One `(Item Class, recipe)` pair (AD-17), or the failure that makes it unrankable. */
export function craftedRow(options: CraftedRowOptions): CraftedRankedRow | PairFailure {
  const { first, recipe, itemLevel, cost, pools, keyed, byKey } = options;
  const scan = scanSummands(options);
  if ('kind' in scan) {
    return scan;
  }
  const ordered = scan.summands.toSorted(compareSummands);
  const asOf = oldestOf(scan.stamps);
  // No summand: fall back to the oldest attempt among the class's entries (AD-10).
  const lastAttemptedAt =
    asOf === undefined
      ? oldestOf(keyed.flatMap(({ entryKey }) => byKey.get(entryKey)?.lastAttemptedAt ?? []))
      : undefined;
  const grossPayout = ordered.reduce((sum, summand) => sum + summand.contribution, 0);
  return {
    kind: 'crafted',
    classKey: classKeyOf(first.categoryId, first.className),
    categoryId: first.categoryId,
    className: first.className,
    itemLevelMin: lowestFloorOf(keyed),
    recipeId: recipe.id,
    grossPayout,
    craftCost: cost.ok ? expectedCraftCost(cost, scan.usefulShare) : { kind: 'uncostable', currencyId: cost.reason.currencyId },
    // eslint-disable-next-line unicorn/no-null -- boundary: `RankedRow.ev` is `z.number().nullable()` in the contracts schema.
    ev: cost.ok ? grossPayout - expectedCraftCost(cost, scan.usefulShare) : null,
    summands: ordered,
    combinations: scan.combinations,
    provenance: foldPair(pools, { itemLevel, modifierLevelMin: recipe.modifierLevelMin }),
    ...(asOf !== undefined && { asOf }),
    ...(lastAttemptedAt !== undefined && { lastAttemptedAt }),
    trust: craftedTrust({ uncostable: !cost.ok, itemLevel, entries: scan.trusted }),
  };
}
