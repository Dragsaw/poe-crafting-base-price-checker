import { canonicalKey, compareCanonicalKeys } from '@poe/contracts';
import type {
  CraftedCombination,
  CraftedRankedRow,
  CraftedTrackedEntry,
  CraftRecipe,
  CurrencyRate,
  DatasetEntry,
  PriceTrust,
  RankedRow,
  RawRankedRow,
  TrackedEntry,
  WeightsClassPools,
  WeightsFile,
} from '@poe/contracts';

import { craftCost, type CraftCostResult, isJewelCategory, JEWEL_CRAFT_COST } from './craft-cost.ts';
import { classKeyOf, craftedClassesOf } from './crafted-classes.ts';
import type { CrossFileFailure } from './cross-file.ts';
import { assertClock, entryTrust, NO_RECIPE_TRUST, resolvedPrice } from './price-trust.ts';
import { isEmptyPool, poolOf } from './probability.ts';
import { compareOrdering, compareRankedRows } from './rank-order.ts';
import { structuralCounting } from './counts/counts.ts';
import type { CraftingItemLevel } from './crafting-item-level.ts';
import { compareCombinations, craftedRow, lowestFloorOf, type PairFailure } from './rank-crafted-row.ts';
import { groupRawEntries, type NotYetSyncedEntry, type UnrankedEntry } from './rank-raw-groups.ts';

export { compareRankedRows } from './rank-order.ts';
export type { NotYetSyncedEntry, UnrankedEntry } from './rank-raw-groups.ts';

/**
 * The ranking, both branches (AD-17, AD-9, AD-19, AD-20); a threshold not finite or < 0 throws.
 */

export interface RankInput {
  readonly tracked: readonly TrackedEntry[];
  /** The published dataset's entries. */
  readonly dataset: readonly DatasetEntry[];
  /** The one league to value: `data/config.json`'s, or the league that `web` shows (AD-19). */
  readonly activeLeague: string;
  /** The Payout Threshold in divine (FR-7), finite and ≥ 0; any other value throws `RangeError`. */
  readonly threshold: number;
  /** The clock price trust reads ages against, ISO-8601 (AD-10); an unparseable value throws `RangeError`. */
  readonly now: string;
  /** Parsed weights, or `undefined` when absent (AD-24); `partial` is Unrankable (FR-4). */
  readonly weights: WeightsFile | undefined;
  /** Cross-file failures from `crossFileChecks`, once per load; other Unrankable reasons win. */
  readonly crossFileFailures?: readonly Pick<CrossFileFailure, 'categoryId' | 'className'>[];
  /** The Craft Recipes in `recipes.json` order (AD-3); absent or empty fills `recipeless`, not `ordering`. */
  readonly recipes?: readonly CraftRecipe[];
  /** The rate set `core` costs recipes from: `dataset.json`'s `currencyRates` (AD-20). Absent means none. */
  readonly currencyRates?: readonly CurrencyRate[];
  /** The Crafting Item Level `L` (FR-38): a cap, so an entry above it, crafted or raw, is in no list (AD-17). */
  readonly craftingItemLevel: CraftingItemLevel;
}

/**
 * FR-4's five causes (PRD-owned); the EXPERIENCE.md Copy Deck owns their words.
 */
export type UnrankableReason =
  | 'class absent from weights file'
  | 'pool partial'
  | 'class disagrees with weights file'
  | PairFailure['reason'];

/** One Unrankable Item Class: the `(categoryId, className)` pair and its reason. Never a Base Type. */
export interface UnrankableClass {
  readonly categoryId: string;
  readonly className: string;
  readonly reason: UnrankableReason;
  /** Only on a pair that fails under one recipe; else the reason holds under every recipe. */
  readonly recipeId?: string;
}

/** A rankable crafted class while no recipe is published (state 43): no EV, odds or provenance exist. */
export interface RecipelessClass {
  readonly classKey: string;
  readonly categoryId: string;
  readonly className: string;
  /** The lowest floor among the class's non-pruned crafted entries: the jewel-kind floor of FR-36. */
  readonly itemLevelMin: number;
  readonly trust: PriceTrust;
  /** Each non-pruned entry's verdict and active-league price, in `compareCombinations` order. */
  readonly combinations: readonly CraftedCombination[];
}

export interface Ranking {
  /**
   * Every ranked row over every recipe (AD-17): by EV, uncostable rows (EV `null`) last (state 35).
   */
  readonly ordering: readonly RankedRow[];
  /** Costable crafted rows with no priced Combination (FR-1, AD-17), by `compareRankedRows`. Never in `ordering`. */
  readonly unpricedCrafted: readonly CraftedRankedRow[];
  /** Priced raw rows below the threshold, in canonical key order. Never in `ordering`. */
  readonly belowThreshold: readonly RawRankedRow[];
  /** In canonical key order. */
  readonly noListings: readonly UnrankedEntry[];
  /** In canonical key order, each with its reason. */
  readonly notYetSynced: readonly NotYetSyncedEntry[];
  /** In canonical key order. */
  readonly unresolvable: readonly UnrankedEntry[];
  /** One per Unrankable class and failed pair; by `className`, `categoryId`, `recipeId`. */
  readonly unrankable: readonly UnrankableClass[];
  /** Empty unless the recipe set is absent or empty; then each rankable crafted class, by class key. */
  readonly recipeless: readonly RecipelessClass[];
  /** The recipes `core` could not cost, in `recipes.json` file order, each naming its first unrated currency (AD-20). */
  readonly uncostableRecipes: readonly UncostableRecipe[];
  /** Some non-pruned entry has a `priced` observation in `activeLeague`. */
  readonly pricedInLeague: boolean;
}

/** A recipe with no active-league rate for one of its currencies (AD-20, FR-26). */
export interface UncostableRecipe {
  readonly recipeId: string;
  readonly currencyId: string;
}

const byEntryKey = (left: { entryKey: string }, right: { entryKey: string }): number =>
  compareCanonicalKeys(left.entryKey, right.entryKey);

/** `className` by UTF-8 code unit, as the `weights-absent` record sorts; `categoryId` breaks a shared name. */
const byItemClass = (left: UnrankableClass, right: UnrankableClass): number =>
  compareCanonicalKeys(left.className, right.className) ||
  compareCanonicalKeys(left.categoryId, right.categoryId) ||
  compareCanonicalKeys(left.recipeId ?? '', right.recipeId ?? '');

/** The direct lookup `bases[categoryId][className]` (WEIGHTS-FILE-SCHEMA.md); own keys only. */
function unrankableReasonOf(
  weights: WeightsFile | undefined,
  categoryId: string,
  className: string,
): UnrankableReason | undefined {
  const classes = weights !== undefined && Object.hasOwn(weights.bases, categoryId) ? weights.bases[categoryId] : undefined;
  const pools = classes !== undefined && Object.hasOwn(classes, className) ? classes[className] : undefined;
  if (pools === undefined) {
    return 'class absent from weights file';
  }
  if (pools.prefix.poolCoverage === 'partial' || pools.suffix.poolCoverage === 'partial') {
    return 'pool partial';
  }
  // One definition with `poolCoverage`: an empty slot makes the class unrankable under every recipe.
  return isEmptyPool(pools.prefix) || isEmptyPool(pools.suffix) ? 'pool empty' : undefined;
}

interface RankableClass {
  readonly pools: WeightsClassPools;
  readonly entries: CraftedTrackedEntry[];
}

interface CraftedClasses {
  /** Keyed on the serialised pair, so one class with several entries is one row. */
  readonly unrankable: Map<string, UnrankableClass>;
  /** The non-pruned crafted entries of each rankable class, keyed on the serialised pair. */
  readonly rankable: Map<string, RankableClass>;
}

function claimReasonOf(
  input: RankInput,
  disagreeing: ReadonlySet<string>,
  classKey: string,
  first: CraftedTrackedEntry,
): UnrankableReason | undefined {
  return (
    unrankableReasonOf(input.weights, first.categoryId, first.className) ??
    (disagreeing.has(classKey) ? 'class disagrees with weights file' : undefined)
  );
}

function sortCraftedClasses(input: RankInput): CraftedClasses {
  const disagreeing = new Set(
    (input.crossFileFailures ?? []).map((failure) => classKeyOf(failure.categoryId, failure.className)),
  );
  const unrankable = new Map<string, UnrankableClass>();
  const rankable = new Map<string, RankableClass>();
  for (const [classKey, members] of craftedClassesOf(input.tracked)) {
    const [first] = members;
    if (first === undefined) {
      continue;
    }
    const { categoryId, className } = first;
    const reason = claimReasonOf(input, disagreeing, classKey, first);
    if (reason !== undefined) {
      unrankable.set(classKey, { categoryId, className, reason });
      continue;
    }
    const lookup = input.weights === undefined ? undefined : poolOf(input.weights, categoryId, className);
    if (lookup?.ok === true) {
      rankable.set(classKey, { pools: lookup.pools, entries: members });
    }
  }
  return { unrankable, rankable };
}

interface CostedRecipe {
  readonly recipe: CraftRecipe;
  readonly cost: CraftCostResult;
}

/** Where one class's outcome lands: ranked rows, unpriced rows, failed pairs, or the recipeless group. */
interface RankedClasses {
  readonly surviving: RankedRow[];
  readonly unpricedCrafted: CraftedRankedRow[];
  readonly unrankable: Map<string, UnrankableClass>;
  readonly recipeless: RecipelessClass[];
}

interface RankClassContext {
  readonly costed: readonly CostedRecipe[];
  readonly byKey: ReadonlyMap<string, DatasetEntry>;
  readonly input: RankInput;
}

/** Costable with no Combination priced in the active league (FR-1); a below-threshold class stays ranked. */
function isUnpriced(row: CraftedRankedRow): boolean {
  return row.ev !== null && (row.trust.verdict === 'pending' || row.trust.verdict === 'broken');
}

function rankCraftedClass(
  { pools, entries }: RankableClass,
  { costed, byKey, input }: RankClassContext,
  out: RankedClasses,
): void {
  // Canonical key order, so the summation order and so the figure never depend on the input order.
  const keyed = entries
    .map((entry) => ({ entry, entryKey: canonicalKey(entry) }))
    .toSorted((left, right) => compareCanonicalKeys(left.entryKey, right.entryKey));
  const first = keyed[0]?.entry;
  if (first === undefined) {
    return;
  }
  if (costed.length === 0) {
    out.recipeless.push({
      classKey: classKeyOf(first.categoryId, first.className),
      categoryId: first.categoryId,
      className: first.className,
      itemLevelMin: lowestFloorOf(keyed),
      trust: NO_RECIPE_TRUST,
      combinations: keyed
        .map(({ entry, entryKey }): CraftedCombination => {
          const published = byKey.get(entryKey);
          const trust = entryTrust(entry, published, input.activeLeague, input.now);
          const price = resolvedPrice(published, input.activeLeague);
          return price.state === 'priced' ? { entryKey, trust, priceDivine: price.observation.priceDivine } : { entryKey, trust };
        })
        .toSorted(compareCombinations),
    });
    return;
  }
  const isJewel = isJewelCategory(first.categoryId);
  for (const { recipe, cost: recipeCost } of costed) {
    const cost = isJewel && recipeCost.ok ? JEWEL_CRAFT_COST : recipeCost;
    const row = craftedRow({
      first,
      recipe,
      itemLevel: input.craftingItemLevel,
      cost,
      pools,
      keyed,
      byKey,
      activeLeague: input.activeLeague,
      threshold: input.threshold,
      now: input.now,
    });
    if (row.kind === 'pair-failure') {
      out.unrankable.set(JSON.stringify([classKeyOf(first.categoryId, first.className), recipe.id]), {
        categoryId: first.categoryId,
        className: first.className,
        reason: row.reason,
        recipeId: recipe.id,
      });
    } else if (isUnpriced(row)) {
      out.unpricedCrafted.push(row);
    } else {
      out.surviving.push(row);
    }
  }
}

function hasPricedInLeague(input: RankInput, byKey: ReadonlyMap<string, DatasetEntry>): boolean {
  return input.tracked.some((entry) => {
    if (entry.status === 'pruned') {
      return false;
    }
    const price = byKey.get(canonicalKey(entry))?.price;
    return price?.state === 'priced' && price.observation.league === input.activeLeague;
  });
}

function uncostableOf(costed: readonly CostedRecipe[]): UncostableRecipe[] {
  const uncostable: UncostableRecipe[] = [];
  for (const { recipe, cost } of costed) {
    if (!cost.ok) {
      uncostable.push({ recipeId: recipe.id, currencyId: cost.reason.currencyId });
    }
  }
  return uncostable;
}

export function rank(input: RankInput): Ranking {
  if (!Number.isFinite(input.threshold) || input.threshold < 0) {
    throw new RangeError(
      `rank: threshold must be a finite number >= 0, got ${String(input.threshold)}`,
    );
  }
  assertClock(input.now);
  const byKey = new Map(input.dataset.map((published) => [published.entryKey, published]));
  const rates = input.currencyRates ?? [];
  const costed = (input.recipes ?? []).map((recipe) => ({
    recipe,
    cost: craftCost(recipe, rates, input.activeLeague),
  }));

  const capped = { ...input, tracked: input.tracked.filter((entry) => structuralCounting(entry, { craftingItemLevel: input.craftingItemLevel }).counts) };
  const raw = groupRawEntries(capped.tracked, byKey, capped);
  const { unrankable, rankable } = sortCraftedClasses(capped);
  const recipeless: RecipelessClass[] = [];
  const unpricedCrafted: CraftedRankedRow[] = [];
  for (const crafted of rankable.values()) {
    rankCraftedClass(crafted, { costed, byKey, input: capped }, { surviving: raw.surviving, unpricedCrafted, unrankable, recipeless });
  }

  return {
    ordering: raw.surviving.toSorted(compareOrdering),
    unpricedCrafted: unpricedCrafted.toSorted(compareRankedRows),
    belowThreshold: raw.belowThreshold.toSorted(byEntryKey),
    noListings: raw.noListings.toSorted(byEntryKey),
    notYetSynced: raw.notYetSynced.toSorted(byEntryKey),
    unresolvable: raw.unresolvable.toSorted(byEntryKey),
    unrankable: unrankable.values().toArray().toSorted(byItemClass),
    recipeless: recipeless.toSorted((left, right) => compareCanonicalKeys(left.classKey, right.classKey)),
    uncostableRecipes: uncostableOf(costed),
    pricedInLeague: hasPricedInLeague(input, byKey),
  };
}
