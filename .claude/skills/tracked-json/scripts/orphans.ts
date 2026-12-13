/** `pnpm tracked:orphans`: lists each tracked reference that the weights file or the trade catalogue no longer has. */

import { CatalogueItemsFileSchema, CatalogueStatsFileSchema } from '@poe/contracts';

import { isInvokedDirectly } from '../../../../tools/entry-guard/is-invoked-directly.ts';
import { createJsonReader, ITEMS_PATH, REPO_ROOT, STATS_PATH } from './lookup.ts';
import { loadWeights, type ReadJson } from './lookup-weights.ts';
import { findOrphans, type OrphanReport, type TradeIds } from './orphans-entries.ts';
import { isTrackedFile } from './regenerate-entries.ts';

const TRACKED_PATH = 'data/tracked.json';

/** The committed catalogue, which `pnpm catalogue:refresh` takes from live trade2. A named item is a unique, not a base. */
function tradeIdsOf(read: ReadJson): TradeIds {
  const stats = CatalogueStatsFileSchema.parse(read(STATS_PATH));
  const items = CatalogueItemsFileSchema.parse(read(ITEMS_PATH));
  return {
    statIds: new Set(stats.result.flatMap((group) => group.entries.map((entry) => entry.id))),
    baseTypeIds: new Set(items.result.flatMap((group) => group.entries.filter((entry) => entry.name === undefined).map((entry) => entry.type))),
  };
}

export function runOrphans(root: string): OrphanReport {
  const read = createJsonReader(root);
  const tracked = read(TRACKED_PATH);
  if (!isTrackedFile(tracked)) {
    throw new Error(`${TRACKED_PATH}: fails the contracts schema; run pnpm tracked:check`);
  }
  return findOrphans(tracked, loadWeights(read), tradeIdsOf(read));
}

if (isInvokedDirectly(import.meta.url)) {
  const report = runOrphans(REPO_ROOT);
  process.stdout.write(`${JSON.stringify(report, undefined, 2)}\n`);
  process.exitCode = report.ok ? 0 : 1;
}
