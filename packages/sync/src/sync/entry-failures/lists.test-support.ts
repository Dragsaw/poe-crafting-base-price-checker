import { canonicalKey, RARE_JEWELS_TRACKED_SCHEMA_VERSION, rareJewelCanonicalKey } from '@poe/contracts';
import type { createFakeFilesystemPort, DatasetEntry, TrackedEntry } from '@poe/contracts';

import { CATALOGUE_STATS_PATH } from '../../catalogue/catalogue-ids.ts';
import { WEIGHTS_PATH } from '../../catalogue/weights-ids.ts';
import { SYNC_PROFILE_PATHS } from '../../rare-jewels/profile-selection.ts';
import type { SyncProfileName } from '../../rare-jewels/profile-selection.ts';
import { RARE_PATHS } from '../../rare-jewels/test-support.ts';
import { ARCHETYPES, P1, P2, rareDatasetText, rubyWeightsText, S1, statsText, triple } from '../../rare-jewels/triples.test-support.ts';
import { ENTRY, LEAGUE, NOW } from '../test-support.ts';

const HOUR_MS = 3_600_000;

export type Files = NonNullable<Parameters<typeof createFakeFilesystemPort>[0]>;
type Status = TrackedEntry['status'];

const suffixOf = (index: number): string => `explicit.stat_suffix_${String(index).padStart(2, '0')}`;

function craftingFiles(statuses: readonly Status[]): { readonly keys: readonly string[]; readonly tracked: readonly TrackedEntry[] } {
  const tracked = statuses.map((state, index): TrackedEntry => ({ ...ENTRY, itemLevelMin: 50 + index, status: state }));
  return { tracked, keys: tracked.map((entry) => canonicalKey(entry)) };
}

/** Legal triples, each with its own suffix. None can be pinned. */
function rareFiles(count: number): { readonly keys: readonly string[]; readonly files: Files } {
  const suffixes = Array.from({ length: count }, (_, index) => suffixOf(index));
  const entries = suffixes.map((suffix) => triple([P1, P2, suffix]));
  const { result, ...stats } = JSON.parse(statsText()) as { result: { id: string; label: string; entries: object[] }[] };
  return {
    keys: entries.map((entry) => rareJewelCanonicalKey(entry)),
    files: {
      [RARE_PATHS.tracked]: {
        contents: JSON.stringify({
          schemaVersion: RARE_JEWELS_TRACKED_SCHEMA_VERSION,
          archetypes: ARCHETYPES.map((archetype) => ({ ...archetype, suffixStatIds: [S1, ...suffixes] })),
          entries,
        }),
      },
      [CATALOGUE_STATS_PATH]: {
        contents: JSON.stringify({
          ...stats,
          result: result.map((group) => ({
            ...group,
            entries: [...group.entries, ...suffixes.map((id) => ({ id, text: id, type: 'explicit' }))],
          })),
        }),
      },
      [WEIGHTS_PATH]: { contents: rubyWeightsText({ suffixStats: [S1, ...suffixes] }) },
    },
  };
}

/** A price that the last attempt gave; a later index is newer. */
function pricedAt(entryKey: string, observedAt: string): DatasetEntry {
  return {
    entryKey,
    price: {
      state: 'priced',
      observation: {
        league: LEAGUE,
        observedAt,
        priceDivine: 7,
        sampleSize: 1,
        exchangeObservation: { currencyId: 'divine', rate: 1, source: 'measured', league: LEAGUE, asOf: observedAt },
      },
    },
    lastAttemptedAt: observedAt,
    lastSearchId: 'old',
    lastSearchLeague: LEAGUE,
  };
}

export interface List {
  readonly name: SyncProfileName;
  readonly keys: readonly string[];
  readonly tracked: readonly TrackedEntry[];
  readonly files: Files;
}

/** `isPriced`: each entry has a price, the first the oldest, so the order of the pass is the order of `keys`. */
export function listOf(name: SyncProfileName, count: number, { isPriced, pinned = [] }: { readonly isPriced: boolean; readonly pinned?: readonly number[] }): List {
  const statuses = Array.from({ length: count }, (_, index): Status => (pinned.includes(index) ? 'pinned' : 'active'));
  const crafting = craftingFiles(statuses);
  const rare = rareFiles(count);
  const { keys } = name === 'rare-jewels' ? rare : crafting;
  const day = Date.parse(NOW) - 24 * HOUR_MS;
  const entries = keys.map((key, index) => pricedAt(key, new Date(day + index * 60_000).toISOString()));
  return {
    name,
    keys,
    tracked: crafting.tracked,
    files: { ...rare.files, ...(isPriced && { [SYNC_PROFILE_PATHS[name].dataset]: { contents: rareDatasetText(LEAGUE, entries) } }) },
  };
}
