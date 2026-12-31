import nodePath from 'node:path';
import { parseArgs } from 'node:util';

import { rareJewelLegality } from '@poe/core';

import { isInvokedDirectly } from '../entry-guard/is-invoked-directly.ts';
import { readTrackedList, readWeights, required } from './input-files.ts';
import type { Output } from './result.ts';

/** `pnpm rare-jewels:check`: the legality check of a list, offline (AD-47, *Check command*). */

const PROGRAM = 'rare-jewels:check';
const USAGE = `usage: pnpm ${PROGRAM} [path of a list]\n`;

export interface CheckOptions {
  readonly list: string;
  readonly weights: string;
  readonly out: Output;
  readonly error: Output;
}

/** Exit `1` on a violation or an unreadable file. An unvalidated entry is listed and does not fail. */
export function checkList({ list, weights, out, error }: CheckOptions): number {
  const file = required(list, readTrackedList(list));
  if (!file.ok) {
    error.write(`${PROGRAM}: ${file.error}\n`);
    return 1;
  }
  const pools = readWeights(weights);
  if (!pools.ok) {
    error.write(`${PROGRAM}: ${pools.error}\n`);
    return 1;
  }
  const { violations, unvalidated } = rareJewelLegality(file.value, pools.value);
  const active = file.value.entries.filter(({ status }) => status === 'active').length;
  const lines = [
    `${list}: ${String(active)} active entries`,
    `violations: ${String(violations.length)}`,
    ...violations.map(({ entryKey, check, detail }) => `${entryKey} ${check}: ${detail}`),
    `unvalidated: ${String(unvalidated.length)}`,
    ...unvalidated.map(({ entryKey, reason }) => `${entryKey} ${reason}`),
  ];
  out.write(`${lines.join('\n')}\n`);
  return violations.length === 0 ? 0 : 1;
}

const REPO_ROOT = nodePath.resolve(import.meta.dirname, '../..');

/** The list to check, or `undefined` on a usage error. */
export function parseListPath(argv: readonly string[]): string | undefined {
  try {
    const { positionals } = parseArgs({ args: [...argv], options: {}, strict: true, allowPositionals: true });
    const [path = nodePath.join(REPO_ROOT, 'data/rare-jewels/tracked.json'), ...rest] = positionals;
    return rest.length === 0 ? path : undefined;
  } catch {
    return undefined;
  }
}

if (isInvokedDirectly(import.meta.url)) {
  const list = parseListPath(process.argv.slice(2));
  if (list === undefined) {
    process.stderr.write(USAGE);
    process.exitCode = 1;
  } else {
    process.exitCode = checkList({ list, weights: nodePath.join(REPO_ROOT, 'data/weights.json'), out: process.stdout, error: process.stderr });
  }
}
