import nodePath from 'node:path';
import { parseArgs } from 'node:util';

import { CatalogueStatsFileSchema, RareJewelTypeSchema } from '@poe/contracts';
import { jewelPool, type JewelPool, type JewelPoolSources } from '@poe/core';

import { isInvokedDirectly } from '../entry-guard/is-invoked-directly.ts';
import { readTrackedList, readWeights } from '../jewels-curate/input-files.ts';
import { readEnvelope, required, writeAtomically } from '../json-files/json-files.ts';
import type { Output, Result } from '../json-files/result.ts';

/** `pnpm jewels:pools`: writes the jewel pools that the page bundles (AD-53, *Delivery to the page*). */

const PROGRAM = 'jewels:pools';
const USAGE = `usage: pnpm ${PROGRAM}\n`;

const ROOT = nodePath.resolve(import.meta.dirname, '../..');

/** The file that the page bundles. */
export const POOLS_PATH = nodePath.join(ROOT, 'packages/web/src/rare-jewels/stash-search/jewel-pools.json');

export interface PoolOptions {
  readonly dataDirectory: string;
  readonly target: string;
  readonly out: Output;
  readonly error: Output;
}

function readSources(dataDirectory: string): Result<JewelPoolSources> {
  const pathOf = (name: string): string => nodePath.join(dataDirectory, name);
  const weights = required(pathOf('weights.json'), readWeights(pathOf('weights.json')));
  if (!weights.ok) {
    return weights;
  }
  const tracked = required(pathOf('rare-jewels/tracked.json'), readTrackedList(pathOf('rare-jewels/tracked.json')));
  if (!tracked.ok) {
    return tracked;
  }
  const stats = required(pathOf('catalogue/stats.json'), readEnvelope(pathOf('catalogue/stats.json'), { schema: CatalogueStatsFileSchema }));
  return stats.ok ? { ok: true, value: { weights: weights.value, archetypes: tracked.value.archetypes, stats: stats.value } } : stats;
}

/** One item on each line, so that a diff names the modifier that changed. */
function lines(items: readonly unknown[]): string {
  const printed = items.map((item) => `      ${JSON.stringify(item)}`).join(',\n');
  return items.length === 0 ? '[]' : `[\n${printed}\n    ]`;
}

export function serialisePools(pools: readonly JewelPool[]): string {
  const blocks = pools.map(
    ({ jewelType, modifiers, excludedPairs }) =>
      `  "${jewelType}": {\n    "jewelType": "${jewelType}",\n    "modifiers": ${lines(modifiers)},\n    "excludedPairs": ${lines(excludedPairs)}\n  }`,
  );
  return `{\n${blocks.join(',\n')}\n}\n`;
}

/** Exit `1`, with the old file kept, when an input is unreadable or a pool cannot be made. */
export async function writePools({ dataDirectory, target, out, error }: PoolOptions): Promise<number> {
  const fail = (message: string): number => {
    error.write(`${PROGRAM}: ${message}\n`);
    return 1;
  };
  const sources = readSources(dataDirectory);
  if (!sources.ok) {
    return fail(sources.error);
  }
  let pools: readonly JewelPool[];
  try {
    pools = RareJewelTypeSchema.options.map((jewelType) => jewelPool(jewelType, sources.value));
  } catch (error_) {
    return fail(error_ instanceof Error ? error_.message : String(error_));
  }
  const written = await writeAtomically(target, serialisePools(pools));
  if (!written.ok) {
    return fail(written.error);
  }
  const counts = pools.map(({ jewelType, modifiers }) => `${String(modifiers.length)} ${jewelType}`).join(', ');
  out.write(`${PROGRAM}: wrote ${counts} modifiers to ${target}\n`);
  return 0;
}

if (isInvokedDirectly(import.meta.url)) {
  try {
    parseArgs({ args: process.argv.slice(2), options: {}, strict: true });
    process.exitCode = await writePools({
      dataDirectory: nodePath.join(ROOT, 'data'),
      target: POOLS_PATH,
      out: process.stdout,
      error: process.stderr,
    });
  } catch (error) {
    process.stderr.write(`${PROGRAM}: ${String(error)}\n${USAGE}`);
    process.exitCode = 1;
  }
}
