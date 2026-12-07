import type { CatalogueStatsFile, ConfigFile, DatasetFile, RecipesFile, TrackedFile, WeightsFile } from '@poe/contracts';

/** One validated set of AD-36's six artifacts. A Weights File that was absent or invalid is `undefined`. */
export interface LocalDataSet {
  readonly dataset: DatasetFile;
  readonly tracked: TrackedFile;
  readonly config: ConfigFile;
  readonly catalogueStats: CatalogueStatsFile;
  readonly recipes: RecipesFile;
  readonly weights: WeightsFile | undefined;
}

/** What a tap reads: the set, the indices built from it (AD-39), and where it came from. */
export interface LocalData<I> {
  readonly set: LocalDataSet;
  readonly indices: I;
  /** `dataset.generatedAt`: the publish the set came from. */
  readonly version: string;
  /** ISO-8601 UTC time the set validated; story 4.1's staleness clock reads it. */
  readonly fetchedAt: string;
}

export type IndexBuilder<I> = (set: LocalDataSet) => I;

export function localDataOf<I>(set: LocalDataSet, build: IndexBuilder<I>, fetchedAt: string): LocalData<I> {
  return { set, indices: build(set), version: set.dataset.generatedAt, fetchedAt };
}

/** INV-17's bound (OQ-34). */
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

/** Strictly more than 24 h between the last whole-set validation and `at`; an unparsable time is not stale. */
export function isStale(fetchedAt: string, at: string): boolean {
  const age = Date.parse(at) - Date.parse(fetchedAt);
  return age > STALE_AFTER_MS;
}
