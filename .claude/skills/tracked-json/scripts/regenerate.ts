/** `pnpm tracked:regenerate`: rewrites the active crafted entries of `data/tracked.json` from `core` (AD-3, AD-11). */

import { writeFileSync } from 'node:fs';
import nodePath from 'node:path';

import { isInvokedDirectly } from '../../../../tools/entry-guard/is-invoked-directly.ts';
import { createJsonReader, REPO_ROOT } from './lookup.ts';
import { loadWeights } from './lookup-weights.ts';
import { isTrackedFile, regenerateEntries } from './regenerate-entries.ts';
import { UsageError } from './usage-error.ts';

const TRACKED_PATH = 'data/tracked.json';

function main(arguments_: readonly string[]): void {
  const root = parseRoot(arguments_);
  const read = createJsonReader(root);
  const tracked = read(TRACKED_PATH);
  if (!isTrackedFile(tracked)) {
    throw new Error(`${TRACKED_PATH}: fails the contracts schema; run pnpm tracked:check`);
  }
  const { file, summary } = regenerateEntries(tracked, loadWeights(read));
  writeFileSync(nodePath.resolve(root, TRACKED_PATH), `${JSON.stringify(file, undefined, 2)}\n`, { encoding: 'utf8' });
  process.stdout.write(`${JSON.stringify(summary, undefined, 2)}\n`);
}

/** `--root <dir>` names the folder that holds `data/`, so a test can run against a temp copy. */
function parseRoot(arguments_: readonly string[]): string {
  if (arguments_.length === 0) {
    return REPO_ROOT;
  }
  const [flag, root, ...rest] = arguments_;
  if (flag !== '--root' || root === undefined || root === '' || rest.length > 0) {
    throw new UsageError(`unexpected arguments: ${arguments_.join(' ')}`);
  }
  return nodePath.resolve(root);
}

if (isInvokedDirectly(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`pnpm tracked:regenerate: ${message}\n`);
    if (error instanceof UsageError) {
      process.stderr.write('usage: pnpm tracked:regenerate [--root <dir>]\n');
    }
    process.exitCode = 1;
  }
}
