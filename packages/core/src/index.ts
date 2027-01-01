import { INITIAL_SCHEMA_VERSION } from '@poe/contracts';

/** Placeholder export: proves the one workspace edge `core` may have, to contracts (AD-1). */
export const CORE_PLACEHOLDER = `contracts@${INITIAL_SCHEMA_VERSION}:core`;

/** The chunk runner's selection order (AD-7); `.ts` specifiers: `sync:dry` runs bare `node`. */
export { chunkOrder, pinnedToKeep, UNRESOLVABLE_RETRY_MS } from './chunk-order.ts';
export type { ChunkOrder, ChunkOrderInput } from './chunk-order.ts';

/** The ranking, both branches (AD-17): computed at read time, league-scoped, over every recipe. */
export { compareRankedRows, rank } from './rank.ts';

/** The one test of an empty search against a league, for `sync` and Rare Jewels (AD-9, AD-49). */
export { emptySearchInLeague } from './price-trust.ts';

/** Whether a league has a price yet, which ends the old prices (AD-9, AD-19). */
export { isAnyPricedInLeague } from './price-trust.ts';

/** The Crafting Item Levels on offer (FR-38). */
export { CRAFTING_ITEM_LEVELS } from './crafting-item-level.ts';
export type { CraftingItemLevel } from './crafting-item-level.ts';
export { classKeyOf, craftedClassesOf } from './crafted-classes.ts';
export type {
  NotYetSyncedEntry,
  RankInput,
  Ranking,
  RecipelessClass,
  UncostableRecipe,
  UnrankableClass,
  UnrankableReason,
  UnrankedEntry,
} from './rank.ts';

/** The one "counts" predicate and its two steps (AD-39, INV-13). */
export { counts, priceCounting, structuralCounting } from './counts/counts.ts';
export type {
  Counting,
  CountingReason,
  CountsOptions,
  PriceCounting,
  PriceOptions,
  StructuralCounting,
  StructuralOptions,
  UnpricedState,
} from './counts/counts.ts';

/** The stat-filter derivation AD-16 sends, and its rolled-value evaluator (AD-39). */
export { areStatFiltersSatisfied, statFiltersOf } from './stat-filters/stat-filters.ts';
export type { FilterEdge, RolledLine, StatFilter } from './stat-filters/stat-filters.ts';

/** The active-recipe narrowing (FR-35). */
export { isUnderRecipe } from './rank-order.ts';

/** The one FR-36 evaluator (AD-31): each base worth picking up, and its one purpose. */
export { pickUpPurposes } from './pick-up/pick-up.ts';
export type { PickUpEntry, PickUpInput, PickUpPurpose } from './pick-up/pick-up.ts';

/** The one set of clock spans, for every age `core` and `web` read. */
export { DAY_MS, HOUR_MS, MINUTE_MS } from './clock.ts';

/**
 * `craftCost` is per recipe (AD-20): costed from the dataset's rates, or uncostable, never `0`.
 * A jewel class's Craft Cost is `0` under a costable recipe (FR-26).
 */
export { craftCost, isJewelCategory } from './craft-cost.ts';
export type { CraftCostResult } from './craft-cost.ts';

/** Provenance of a crafted pair (AD-10). */
export { foldPair, oldestOf, provenanceOfTier, weakest } from './provenance.ts';

/** The cross-file checks and the unvalidated marks (AD-17). */
export {
  classDiscriminability,
  coOccur,
  coRollable,
  crossFileChecks,
  edgeAlignment,
  emptyContainment,
  isPoolCheckable,
  kindAgreement,
  lineSetCompleteness,
  scopedPools,
} from './cross-file.ts';
export type { CrossFileFailure, CrossFileResult, ScopedPools, SlotScope, UnvalidatedMark } from './cross-file.ts';

/** The probability term (AD-11, AD-17). */
export {
  affixProbability,
  combinationProbability,
  isContaining as contains,
  isCovering as covers,
  eligible,
  interval,
  isEmptyPool,
  isExcludedBy,
  lineSet,
  needs,
  ownInterval,
  poolOf,
  recipeReach,
  secondDraw,
  statIds,
  isUntrackable as untrackable,
  untrackableReason,
} from './probability.ts';
export type {
  CombinationInput,
  Interval,
  PoolLookup,
  ProbabilityReason,
  ProbabilityResult,
  RecipeReach,
  RecipeScope,
  ReferenceLine,
  Slot,
  UntrackableReason,
} from './probability.ts';

/** The useful-transmute test of the augment rule (AD-39, FR-26). */
export { isUsefulTransmute } from './useful-transmute/useful-transmute.ts';
export type { UsefulTransmuteInput } from './useful-transmute/useful-transmute.ts';

/** The legality of a jewel triple and of one pair of its modifiers (AD-47). */
export { rareJewelLegality, rareJewelPairLegality } from './rare-jewels/legality.ts';
export type {
  RareJewelCheck,
  RareJewelLegality,
  RareJewelModifier,
  RareJewelPairVerdict,
  RareJewelUnvalidated,
  RareJewelViolation,
} from './rare-jewels/legality.ts';

/** The 3-Mod Leaderboard and the triples without a price, at read time (AD-49). */
export { rankRareJewels } from './rare-jewels/leaderboard.ts';
export type {
  RareJewelCounts,
  RareJewelLeaderboard,
  RareJewelNotYetSynced,
  RareJewelRow,
  RareJewelUnpriced,
} from './rare-jewels/leaderboard.ts';
export type { ActiveRareJewelEntry, RareJewelFilter, RareJewelInput, RareJewelSearchFields } from './rare-jewels/priced-triples.ts';

/** The synergy anchors of single modifiers and pairs, and their support bound (AD-49). */
export { MIN_SYNERGY_SUPPORT, summariseModSynergy } from './rare-jewels/synergy.ts';
export type {
  RareJewelCompletion,
  RareJewelPairAnchor,
  RareJewelSynergy,
  RareJewelSynergyAnchor,
  RareJewelSynergyOrder,
} from './rare-jewels/synergy.ts';

/** The four-modifier jackpots inferred from triple prices, at read time (AD-49). */
export { inferFourModJackpots } from './rare-jewels/jackpots.ts';
export type { RareJewelJackpot, RareJewelJackpotConstituent, RareJewelJackpotLift } from './rare-jewels/jackpots.ts';

/** The stash searches and the jewel pool that they read (AD-53). */
export { jewelPool } from './rare-jewels/jewel-pool.ts';
export type { JewelPool, JewelPoolModifier, JewelPoolSources } from './rare-jewels/jewel-pool.ts';
export { GOOD_SEARCH_SHARE, JACKPOT_LIMIT_DIVINE, stashSearches, stashSearchTriples } from './rare-jewels/stash-search.ts';
export type { StashSearch, StashSearches, StashSearchTriple, WorthTriple } from './rare-jewels/stash-search.ts';

/** The craft chances of each magic jewel, and the ranked list of the Craft tab (AD-54). */
export { craftBoard, STILL_PRICED_SHARE } from './rare-jewels/craft/craft-board.ts';
export type { CraftBoard, CraftBoardRow, CraftBoardRows, CraftBoardSection, CraftCompletion } from './rare-jewels/craft/craft-board.ts';
export { craftChances } from './rare-jewels/craft/craft-chances.ts';
export type { CraftChance, CraftChanceRow, CraftChances } from './rare-jewels/craft/craft-chances.ts';

/** Pool coverage (AD-27). */
export { poolCoverage } from './coverage.ts';
export type { PoolCoverage } from './coverage.ts';
