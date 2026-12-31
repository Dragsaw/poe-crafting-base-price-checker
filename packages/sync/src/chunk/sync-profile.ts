/** What makes one workload of the chunk runner differ from another (AD-46, rare-jewels spine). */

import { canonicalKey, compareTrackedEntries } from '@poe/contracts';
import type { DatasetEntry, EnvelopeResult, FilesystemPort, SyncRunRecord, TrackedEntry } from '@poe/contracts';
import { poolCoverage } from '@poe/core';

import type { CatalogueIds } from '../catalogue/catalogue-ids.ts';
import { checkWeightsIds, readWeightsIds, weightsAbsentRecord } from '../catalogue/weights-ids.ts';
import { explainTrackedVersion, parseTrackedFile } from '../load-data-file.ts';
import type { VersionRefusalExplainer } from '../load-data-file.ts';
import { createPricingStep } from '../pricing/price-entry.ts';
import type { PricingStepOptions } from '../pricing/price-entry.ts';
import { UnknownClassBaseTypeError } from '../pricing/search-body.ts';
import { checkCatalogue } from './catalogue-check.ts';
import { CrossFileGateError, crossFileGate } from './cross-file-gate.ts';
import type { ChunkStep } from './run-chunk.ts';
import { DATASET_PATH, PROGRESS_PATH, REPORT_PATH, TRACKED_PATH } from './run-chunk/data-paths.ts';
import type { CoverageFigures } from './run-chunk/run-state.ts';

/** What the runner itself reads of an entry. */
export type CuratedEntry = Pick<TrackedEntry, 'status'>;

type RefusalClass = abstract new (...parameters: never[]) => Error;

/** The part that does not depend on the entry type: the session and `auth-status` need no more. */
export interface ProfileFiles {
  readonly paths: {
    readonly tracked: string;
    readonly dataset: string;
    readonly report: string;
    readonly progress: string;
  };
  /** The profile's own errors that only an input edit clears; shared code's are not listed. */
  readonly refusals: readonly RefusalClass[];
}

export interface RunStartContext<Entry> {
  readonly fs: FilesystemPort;
  readonly entries: readonly Entry[];
  /** The published entries as loaded under the lock; absent is empty. */
  readonly dataset: readonly DatasetEntry[];
  readonly ids: CatalogueIds;
  readonly log: (line: string) => void;
}

export interface RunStartCheck {
  readonly coverageFigures: CoverageFigures;
  /** The offline marks (AD-9). They publish beneath the step entries. */
  readonly marked: readonly DatasetEntry[];
  readonly records: readonly SyncRunRecord[];
  /** The keys kept out of this chunk's order. */
  readonly excludedKeys: ReadonlySet<string>;
  /** The dataset entries the rotation reads; never published. */
  readonly orderDataset: readonly DatasetEntry[];
  /** Throws a refusal. Called after the runner stored the rest, so the failure report holds it. */
  readonly gate: () => void;
}

export interface SyncProfile<Entry extends CuratedEntry> extends ProfileFiles {
  readonly parseTracked: (data: unknown) => EnvelopeResult<{ readonly entries: readonly Entry[] }>;
  readonly explainTrackedVersion?: VersionRefusalExplainer;
  readonly keyOf: (entry: Entry) => string;
  /** Breaks a tie in the rotation; the rotation rows of AD-7 hold for each profile. */
  readonly compareEntries: (left: Entry, right: Entry) => number;
  readonly createStep: (options: PricingStepOptions) => ChunkStep<Entry>;
  /** Left out before `resolveRates`, so a rate here is not priced with, published or reported (AD-48). */
  readonly unusedCurrencyIds?: readonly string[];
  /** The view shows the previous league until the active one has a price, so a search keeps those prices (AD-9). */
  readonly showsPreviousLeague?: true;
  /** Offline, before the order and any request. Refuse in `gate`: a rejection drops the records. */
  readonly checkRunStart: (context: RunStartContext<Entry>) => Promise<RunStartCheck>;
}

/** The catalogue check (AD-9, AD-25), the weights ids and the cross-file gate (AD-17). */
async function checkCraftingBases(context: RunStartContext<TrackedEntry>): Promise<RunStartCheck> {
  const { fs, entries, dataset, ids } = context;
  // An absent file is recorded and the run goes on (AD-12); a present one has its ids checked,
  // report-only (AD-9).
  const weights = await readWeightsIds(fs);
  const file = weights.kind === 'present' ? weights.file : undefined;
  const coverageFigures = (file === undefined ? undefined : poolCoverage(entries, file)) ?? {};
  const { marked, records, excludedKeys, orderDataset } = checkCatalogue(entries, dataset, ids);
  return {
    coverageFigures,
    marked,
    records: [
      ...records,
      ...(weights.kind === 'absent' ? [weightsAbsentRecord(entries)] : checkWeightsIds(weights, ids)),
    ],
    excludedKeys,
    orderDataset,
    gate: () => {
      crossFileGate(entries, file);
    },
  };
}

export const CRAFTING_BASES_PROFILE: SyncProfile<TrackedEntry> = {
  paths: { tracked: TRACKED_PATH, dataset: DATASET_PATH, report: REPORT_PATH, progress: PROGRESS_PATH },
  refusals: [CrossFileGateError, UnknownClassBaseTypeError],
  parseTracked: parseTrackedFile,
  explainTrackedVersion,
  keyOf: canonicalKey,
  compareEntries: compareTrackedEntries,
  createStep: createPricingStep,
  // The Mirror rate serves the rare jewels only (AD-48, OQ-54).
  unusedCurrencyIds: ['mirror'],
  showsPreviousLeague: true,
  checkRunStart: checkCraftingBases,
};
