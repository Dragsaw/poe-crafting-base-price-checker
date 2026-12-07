import type { LocalData, LocalDataSet } from '../../domain/local-data.ts';
import type { SettingsLineState } from '../../domain/settings-line-state.ts';
import { type ArtifactKey, validateArtifacts } from '../local-data/artifacts.ts';

export const PUBLISHED_AT = '2026-12-06T21:11:47.998Z';

/** Six small bodies that pass their schemas; `generatedAt` is the Local Data version. */
export function validBodies(generatedAt = PUBLISHED_AT): Record<ArtifactKey, unknown> {
  return {
    dataset: { schemaVersion: '1.0.0', league: 'Forbidden Rites', generatedAt, entries: [], currencyRates: [] },
    tracked: { schemaVersion: '3.0.0', entries: [] },
    config: { schemaVersion: '1.0.0', league: 'Forbidden Rites', minChunkSearches: 1 },
    catalogueStats: { schemaVersion: '1.0.0', result: [] },
    recipes: { schemaVersion: '1.0.0', recipes: [] },
    weights: { schemaVersion: '7.0.0', gamePatch: '0.5.5.4.2', producer: { id: 'producer', generatedAt }, bases: {} },
  };
}

function validSet(generatedAt = PUBLISHED_AT): LocalDataSet {
  const validation = validateArtifacts(validBodies(generatedAt));
  if (!validation.ok) {
    throw new Error(`fixture bodies refused: ${validation.path}`);
  }
  return validation.set;
}

/** A Local Data source that always holds `localData`. */
export function fixedLocalData(localData: LocalData<unknown> | undefined): { current(): LocalData<unknown> | undefined } {
  return { current: () => localData };
}

export function localDataAt(version = PUBLISHED_AT): LocalData<unknown> {
  return { set: validSet(version), indices: {}, version, fetchedAt: '2026-12-06T22:00:00.000Z' };
}

/** A Settings Line source that always answers `state`. */
export function fixedSettings(state: SettingsLineState): { read(): Promise<SettingsLineState> } {
  return { read: () => Promise.resolve(state) };
}

export const PRESENT_SETTINGS: SettingsLineState = {
  kind: 'present',
  settings: { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 },
};
