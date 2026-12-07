import { canonicalKey } from '@poe/contracts';
import type { DatasetEntry, ItemClass, SettingsLine, TrackedEntry, WeightsFile } from '@poe/contracts';
import { counts, crossFileChecks, isEmptyPool, poolOf, statFiltersOf } from '@poe/core';
import type { Counting, StatFilter } from '@poe/core';

import type { LocalData, LocalDataSet } from './local-data.ts';
import { buildStatIndex, type StatIndex } from './stat-index.ts';

type CraftedEntry = Extract<TrackedEntry, { readonly kind: 'crafted' }>;

interface CraftedOfClass {
  readonly entry: CraftedEntry;
  readonly filters: readonly StatFilter[];
  readonly published: DatasetEntry | undefined;
}

/** Built once per Local Data swap (AD-36, AD-39); a tap only looks things up in it. */
export interface AdvisorIndices {
  readonly stats: StatIndex;
  /** Tracked and Weights File pairs: the classes the resolver can name. */
  readonly classes: readonly ItemClass[];
  readonly recipeIds: ReadonlySet<string>;
  /** Keyed by `classKey`. */
  readonly crafted: ReadonlyMap<string, readonly CraftedOfClass[]>;
  /** The crafted classes that are Unrankable (FR-4, OQ-42), keyed by `classKey`; empty without a Weights File. */
  readonly unrankable: ReadonlySet<string>;
  /** Whether the dataset holds a `priced` observation in `config.json`'s league: AD-40's step 4. */
  readonly hasReferenceLeaguePrice: boolean;
}

export interface SellCandidate {
  readonly filters: readonly StatFilter[];
  /** Kept whole, not as a flag: the sell guard reads the `other-league` reason (AD-40). */
  readonly counting: Counting;
}

/** Keyed by `classKey`. */
export type SellIndex = ReadonlyMap<string, readonly SellCandidate[]>;

export const classKey = ({ categoryId, className }: ItemClass): string => JSON.stringify([categoryId, className]);

function classesOf(set: LocalDataSet): ItemClass[] {
  const pairs = new Map<string, ItemClass>();
  const add = (pair: ItemClass): void => {
    pairs.set(classKey(pair), { categoryId: pair.categoryId, className: pair.className });
  };
  for (const entry of set.tracked.entries) {
    add(entry);
  }
  const weighted = Object.entries(set.weights?.bases ?? {});
  for (const [categoryId, classes] of weighted) {
    for (const className of Object.keys(classes)) {
      add({ categoryId, className });
    }
  }
  return pairs.values().toArray();
}

function craftedOf(set: LocalDataSet): Map<string, CraftedOfClass[]> {
  const published = new Map(set.dataset.entries.map((entry) => [entry.entryKey, entry] as const));
  const crafted = new Map<string, CraftedOfClass[]>();
  for (const entry of set.tracked.entries) {
    if (entry.kind !== 'crafted') {
      continue;
    }
    const key = classKey(entry);
    const ofClass = crafted.get(key) ?? [];
    ofClass.push({ entry, filters: statFiltersOf(entry), published: published.get(canonicalKey(entry)) });
    crafted.set(key, ofClass);
  }
  return crafted;
}

function isUnrankablePool(weights: WeightsFile, { categoryId, className }: ItemClass): boolean {
  const lookup = poolOf(weights, categoryId, className);
  if (!lookup.ok) {
    return true;
  }
  const { prefix, suffix } = lookup.pools;
  return prefix.poolCoverage === 'partial' || suffix.poolCoverage === 'partial' || isEmptyPool(prefix) || isEmptyPool(suffix);
}

function unrankableOf(set: LocalDataSet, crafted: ReadonlyMap<string, readonly CraftedOfClass[]>): Set<string> {
  const unrankable = new Set<string>();
  const { weights } = set;
  if (weights === undefined) {
    return unrankable;
  }
  const failing = new Set(crossFileChecks(set.tracked.entries, weights).failures.map((failure) => classKey(failure)));
  for (const [key, [first]] of crafted) {
    if (first !== undefined && (failing.has(key) || isUnrankablePool(weights, first.entry))) {
      unrankable.add(key);
    }
  }
  return unrankable;
}

/** The Local Data holder's index builder. It may throw, which keeps the current set (AD-36). */
export function buildAdvisorIndices(set: LocalDataSet): AdvisorIndices {
  const crafted = craftedOf(set);
  return {
    stats: buildStatIndex(set.catalogueStats),
    classes: classesOf(set),
    recipeIds: new Set(set.recipes.recipes.map((recipe) => recipe.id)),
    crafted,
    unrankable: unrankableOf(set, crafted),
    hasReferenceLeaguePrice: set.dataset.entries.some(
      ({ price }) => price.state === 'priced' && price.observation.league === set.config.league,
    ),
  };
}

const memo = new WeakMap<LocalData<AdvisorIndices>, { readonly threshold: number; readonly index: SellIndex }>();

/** Each crafted entry's `counts` result without the cap (OQ-32); rebuilt for a new Local Data set or threshold only (INV-7). */
export function sellIndexOf(localData: LocalData<AdvisorIndices>, { threshold }: Pick<SettingsLine, 'threshold'>): SellIndex {
  const held = memo.get(localData);
  if (held?.threshold === threshold) {
    return held.index;
  }
  const options = { activeLeague: localData.set.config.league, threshold };
  const index = new Map(
    localData.indices.crafted
      .entries()
      .map(([key, entries]) => [key, entries.map(({ entry, filters, published }) => ({ filters, counting: counts(entry, published, options) }))] as const),
  );
  memo.set(localData, { threshold, index });
  return index;
}
