import { RARE_JEWELS_TRACKED_SCHEMA_VERSION, RareJewelTrackedFileSchema } from '@poe/contracts';

import { artifact, ARTIFACTS, type LoadedSet } from '../load/artifacts';

/** The files Rare Jewels fetches (AD-51). An absent list or dataset is state 52, so neither is `required`. */
export const RARE_JEWEL_ARTIFACTS = {
  tracked: artifact('rare-jewels/tracked.json', 'tolerable', RareJewelTrackedFileSchema, RARE_JEWELS_TRACKED_SCHEMA_VERSION),
  dataset: artifact('rare-jewels/dataset.json', 'tolerable', ARTIFACTS.dataset.schema, ARTIFACTS.dataset.expected),
  syncReport: artifact('rare-jewels/sync-report.json', 'tolerable', ARTIFACTS.syncReport.schema, ARTIFACTS.syncReport.expected),
  config: ARTIFACTS.config,
  catalogueStats: ARTIFACTS.catalogueStats,
} as const;

export type RareJewelSet = LoadedSet<typeof RARE_JEWEL_ARTIFACTS>;

/** AD-51 order. When several files fail, the screen names the first of them in this order. */
export const RARE_JEWEL_ARTIFACT_ORDER = [
  'tracked',
  'dataset',
  'syncReport',
  'config',
  'catalogueStats',
] as const satisfies readonly (keyof typeof RARE_JEWEL_ARTIFACTS)[];
