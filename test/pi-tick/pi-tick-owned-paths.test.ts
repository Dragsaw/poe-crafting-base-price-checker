import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, it } from 'vitest';

import { OPS_PI, readText, REPO_ROOT } from '../pi-tick-sandbox.ts';

const PROFILE_SELECTION = 'packages/sync/src/rare-jewels/profile-selection.ts';
const OUTPUT_LIST = /^readonly ([A-Z_]+)_OUTPUTS=\((.+)\)\r?$/gm;

interface OutputPaths {
  readonly dataset: string;
  readonly report: string;
  readonly progress: string;
}

// Computed, so `tsc` does not pull the types of `packages/sync` into the tools project.
async function loadPathMap(): Promise<Readonly<Record<string, OutputPaths>>> {
  const module = (await import(pathToFileURL(path.join(REPO_ROOT, PROFILE_SELECTION)).href)) as {
    SYNC_PROFILE_PATHS: Readonly<Record<string, OutputPaths>>;
  };
  return module.SYNC_PROFILE_PATHS;
}

describe('the owned lists of ops/pi/tick.sh', () => {
  it('equal the output paths of each profile in the path map of packages/sync', async () => {
    const lists = readText(OPS_PI, 'tick.sh').matchAll(OUTPUT_LIST).map(
      ([, name = '', paths = '']) => [name.toLowerCase().replaceAll('_', '-'), new Set(paths.split(' '))] as const,
    );
    const expected = Object.entries(await loadPathMap()).map(
      ([name, { dataset, report, progress }]) => [name, new Set([dataset, report, progress])] as const,
    );
    expect(expected.length).toBeGreaterThan(0);
    expect(new Map(lists)).toEqual(new Map(expected));
  });
});
