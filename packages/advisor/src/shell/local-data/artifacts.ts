import {
  CatalogueStatsFileSchema,
  ConfigFileSchema,
  DatasetFileSchema,
  parseEnvelope,
  RecipesFileSchema,
  SUPPORTED_SCHEMA_VERSION,
  TRACKED_SCHEMA_VERSION,
  TrackedFileSchema,
  WEIGHTS_SCHEMA_VERSION,
  WeightsFileSchema,
} from '@poe/contracts';

import type { LocalDataSet } from '../../domain/local-data.ts';

/** The one Pages site the Advisor reads (AD-36). */
export const PAGES_BASE_URL = 'https://dragsaw.github.io/poe-crafting-base-price-checker/';

export type ArtifactKey = keyof LocalDataSet;

interface ArtifactDescriptor {
  readonly path: string;
  readonly schema: Parameters<typeof parseEnvelope>[0];
  /** `parseEnvelope` compares the major only. */
  readonly expected: string;
  readonly required: boolean;
}

/** AD-36's six artifacts; only `weights.json` is optional. */
export const LOCAL_DATA_ARTIFACTS: Readonly<Record<ArtifactKey, ArtifactDescriptor>> = {
  dataset: { path: 'dataset.json', schema: DatasetFileSchema, expected: SUPPORTED_SCHEMA_VERSION, required: true },
  tracked: { path: 'tracked.json', schema: TrackedFileSchema, expected: TRACKED_SCHEMA_VERSION, required: true },
  config: { path: 'config.json', schema: ConfigFileSchema, expected: SUPPORTED_SCHEMA_VERSION, required: true },
  catalogueStats: { path: 'catalogue/stats.json', schema: CatalogueStatsFileSchema, expected: SUPPORTED_SCHEMA_VERSION, required: true },
  recipes: { path: 'recipes.json', schema: RecipesFileSchema, expected: SUPPORTED_SCHEMA_VERSION, required: true },
  weights: { path: 'weights.json', schema: WeightsFileSchema, expected: WEIGHTS_SCHEMA_VERSION, required: false },
};

export const ARTIFACT_KEYS = Object.keys(LOCAL_DATA_ARTIFACTS) as readonly ArtifactKey[];

/** Parsed JSON bodies by artifact; a key left out is an artifact that was absent. */
export type RawArtifacts = Partial<Readonly<Record<ArtifactKey, unknown>>>;

type RefusalReason = 'absent' | 'unknown-major' | 'malformed-version' | 'invalid';

export type ArtifactsValidation =
  | {
      readonly ok: true;
      readonly set: LocalDataSet;
      /** The bodies that validated, as received: what is persisted. */
      readonly valid: RawArtifacts;
    }
  | { readonly ok: false; readonly path: string; readonly reason: RefusalReason };

/** One check for a fetched set and a persisted copy alike: both are trust boundaries. */
export function validateArtifacts(raw: RawArtifacts): ArtifactsValidation {
  const set: Partial<Record<ArtifactKey, unknown>> = {};
  const valid: Partial<Record<ArtifactKey, unknown>> = {};
  for (const key of ARTIFACT_KEYS) {
    const descriptor = LOCAL_DATA_ARTIFACTS[key];
    const body = raw[key];
    const result = body === undefined ? undefined : parseEnvelope(descriptor.schema, body, descriptor.expected);
    if (result?.ok === true) {
      set[key] = result.value;
      valid[key] = body;
    } else if (descriptor.required) {
      return { ok: false, path: descriptor.path, reason: result === undefined ? 'absent' : result.reason };
    }
  }
  // Each member passed its own schema above; only the optional `weights` can be missing.
  return { ok: true, set: set as LocalDataSet, valid };
}
