import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { readText, REPO_ROOT } from '../pi-tick-sandbox.ts';

const CODE_FILTER = /^ +code:\r?\n((?: +- '.+'\r?\n)+)/m;
const QUOTED = /'(.+)'/g;

function codeGlobs(): string[] {
  const block = CODE_FILTER.exec(readText(REPO_ROOT, '.github/workflows/test.yml'))?.[1] ?? '';
  return block.matchAll(QUOTED).map(([, glob = '']) => glob).toArray();
}

describe('the path filter of the Tests workflow', () => {
  it.each(['ops/pi/tick.sh', 'ops/pi/poe-sync.service', 'tools/jewels-curate/pools.json', 'data/rare-jewels/tracked.json'])(
    'runs the gate for a change of %s',
    (file) => {
      expect(codeGlobs().filter((glob) => path.posix.matchesGlob(file, glob))).not.toEqual([]);
    },
  );
});
