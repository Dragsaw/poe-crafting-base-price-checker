/** The two offline run-start checks of the rare jewels, in the order of AD-46: catalogue, then legality. */

import { rareJewelCanonicalKey } from '@poe/contracts';
import type { DatasetEntry, RareJewelArchetype, RareJewelTrackedEntry, UnresolvableRecord } from '@poe/contracts';
import { rareJewelLegality } from '@poe/core';
import type { RareJewelLegality } from '@poe/core';

import { CATALOGUE_STATS_PATH } from '../catalogue/catalogue-ids.ts';
import type { CatalogueIds } from '../catalogue/catalogue-ids.ts';
import { readWeightsIds } from '../catalogue/weights-ids.ts';
import { markUnresolvable } from '../chunk/catalogue-check.ts';
import type { CatalogueCheck } from '../chunk/catalogue-check.ts';
import { CrossFileGateError } from '../chunk/cross-file-gate.ts';
import type { RunStartCheck, RunStartContext } from '../chunk/sync-profile.ts';
import { EXACT_COUNT_STAT_ID } from './search-body.ts';

/** An entry with the archetypes of its file: the legality check reads the slots from them (AD-47). */
export type RareJewelWorkItem = RareJewelTrackedEntry & {
  readonly archetypes: readonly RareJewelArchetype[];
};

/** Without the stat, a search would also match a jewel with a fourth modifier (AD-48, INV-5). */
export class MissingCountStatError extends Error {
  constructor() {
    super(`${CATALOGUE_STATS_PATH} lacks ${EXACT_COUNT_STAT_ID}, the exact-count stat of every rare-jewel search`);
    this.name = 'MissingCountStatError';
  }
}

/** As in `catalogue-check.ts`: it brings a recovered entry forward in the order, and never publishes. */
const RECOVERED: DatasetEntry['price'] = { state: 'not-yet-synced', reason: 'never-synced' };

function checkEntryStats(
  entries: readonly RareJewelWorkItem[],
  dataset: readonly DatasetEntry[],
  ids: CatalogueIds,
): CatalogueCheck {
  const published = new Map(dataset.map((entry) => [entry.entryKey, entry]));
  const marked: DatasetEntry[] = [];
  const records: UnresolvableRecord[] = [];
  const excludedKeys = new Set<string>();
  const resolvedKeys = new Set<string>();

  for (const entry of entries) {
    if (entry.status === 'pruned') {
      continue;
    }
    const entryKey = rareJewelCanonicalKey(entry);
    const missing = entry.statIds.filter((statId) => !ids.statIds.has(statId));
    if (missing.length === 0) {
      resolvedKeys.add(entryKey);
      continue;
    }
    excludedKeys.add(entryKey);
    marked.push(markUnresolvable(entryKey, published.get(entryKey)));
    for (const identifier of missing) {
      records.push({ kind: 'unresolvable', entryKey, identifier, identifierKind: 'statId' });
    }
  }

  const orderDataset = dataset.map((entry) =>
    entry.price.state === 'unresolvable' && resolvedKeys.has(entry.entryKey) ? { ...entry, price: RECOVERED } : entry,
  );
  return { marked, records, excludedKeys, orderDataset };
}

const UNVALIDATED_REASONS = ['partial-pool', 'weights-absent'] as const;

function logUnvalidated({ unvalidated }: RareJewelLegality, log: (line: string) => void): void {
  for (const reason of UNVALIDATED_REASONS) {
    const count = unvalidated.filter((entry) => entry.reason === reason).length;
    if (count > 0) {
      log(`sync: unvalidated active triples: ${String(count)} (${reason})`);
    }
  }
}

export async function checkRareJewels(context: RunStartContext<RareJewelWorkItem>): Promise<RunStartCheck> {
  const { fs, entries, dataset, ids, log } = context;
  const catalogue = { coverageFigures: {}, ...checkEntryStats(entries, dataset, ids) };
  // Before the Weights File: a file that cannot be read must not hide this refusal.
  if (!ids.statIds.has(EXACT_COUNT_STAT_ID)) {
    return {
      ...catalogue,
      gate: () => {
        throw new MissingCountStatError();
      },
    };
  }

  const weights = await readWeightsIds(fs);
  const legality = rareJewelLegality(
    { archetypes: [...(entries[0]?.archetypes ?? [])], entries: [...entries] },
    weights.kind === 'present' ? weights.file : undefined,
  );
  logUnvalidated(legality, log);
  return {
    ...catalogue,
    gate: () => {
      if (legality.violations.length > 0) {
        throw new CrossFileGateError(
          legality.violations.map(({ check, entryKey, jewelType, detail }) => ({
            check,
            entryKey,
            categoryId: 'jewel',
            className: jewelType,
            detail,
          })),
        );
      }
    },
  };
}
