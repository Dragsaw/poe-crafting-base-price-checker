import { localDataOf, type LocalData, type LocalDataSet } from '../../domain/local-data.ts';
import { type AdvisorIndices, buildAdvisorIndices } from '../../domain/sell-index.ts';
import type { SettingsLineState } from '../../domain/settings-line-state.ts';
import { type ArtifactKey, validateArtifacts } from '../local-data/artifacts.ts';

export const PUBLISHED_AT = '2026-12-06T21:11:47.998Z';

const EMPTY_POOLS = { prefix: { poolCoverage: 'complete', entries: [] }, suffix: { poolCoverage: 'complete', entries: [] } };

/**
 * Six small bodies that pass their schemas; `generatedAt` is the Local Data version. The Weights File
 * names the rig's capture class and no crafted entry tracks it, so a two-modifier tap is *vendor*.
 */
export function validBodies(generatedAt = PUBLISHED_AT): Record<ArtifactKey, unknown> {
  return {
    dataset: { schemaVersion: '1.0.0', league: 'Forbidden Rites', generatedAt, entries: [], currencyRates: [] },
    tracked: { schemaVersion: '3.0.0', entries: [] },
    config: { schemaVersion: '1.0.0', league: 'Forbidden Rites', minChunkSearches: 1 },
    catalogueStats: { schemaVersion: '1.0.0', result: [] },
    recipes: {
      schemaVersion: '1.0.0',
      recipes: [
        {
          id: 'greater',
          currencies: [
            { currencyId: 'greater-orb-of-transmutation', quantity: 1 },
            { currencyId: 'greater-orb-of-augmentation', quantity: 1 },
          ],
          modifierLevelMin: 44,
        },
      ],
    },
    weights: {
      schemaVersion: '7.0.0',
      gamePatch: '0.5.5.4.2',
      producer: { id: 'producer', generatedAt },
      bases: { 'armour.chest': { Body_Armours_str_dex: EMPTY_POOLS } },
    },
  };
}

function validSet(generatedAt = PUBLISHED_AT): LocalDataSet {
  const validation = validateArtifacts(validBodies(generatedAt));
  if (!validation.ok) {
    throw new Error(`fixture bodies refused: ${validation.path}`);
  }
  return validation.set;
}

type LocalDataSource = { current(): LocalData<AdvisorIndices> | undefined };

/** A Local Data source that always holds `localData`. */
export function fixedLocalData(localData: LocalData<AdvisorIndices> | undefined): LocalDataSource {
  return { current: () => localData };
}

export function localDataAt(version = PUBLISHED_AT): LocalData<AdvisorIndices> {
  return localDataOf(validSet(version), buildAdvisorIndices, '2026-12-06T22:00:00.000Z');
}

/** A Settings Line source that always answers `state`. */
export function fixedSettings(state: SettingsLineState): { read(): Promise<SettingsLineState> } {
  return { read: () => Promise.resolve(state) };
}

export const PRESENT_SETTINGS: SettingsLineState = {
  kind: 'present',
  settings: { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 },
};
