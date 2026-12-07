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

/** The builder until story 2.5 supplies the sell index: no index at all. */
export const buildNoIndices: IndexBuilder<Readonly<Record<string, never>>> = () => ({});

export function localDataOf<I>(set: LocalDataSet, build: IndexBuilder<I>, fetchedAt: string): LocalData<I> {
  return { set, indices: build(set), version: set.dataset.generatedAt, fetchedAt };
}
