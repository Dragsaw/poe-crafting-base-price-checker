import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { readText, REPO_ROOT } from '../pi-tick-sandbox.ts';

const ENTRY = /^\s*-\s+(?:'([^']+)'|"([^"]+)"|([^\s'"#]+))\s*(?:#.*)?$/;
const SKIPPED = /^\s*(?:#.*)?$/;

/** The globs of the `code:` list: quoted or bare, with comments and blank lines between them. */
function codeGlobs(workflow: string): string[] {
  const lines = workflow.split(/\r?\n/);
  const globs: string[] = [];
  const listed = lines.slice(lines.findIndex((text) => text.trim() === 'code:') + 1);
  for (const line of listed) {
    const entry = ENTRY.exec(line);
    if (entry !== null) {
      globs.push(entry[1] ?? entry[2] ?? entry[3] ?? '');
    } else if (!SKIPPED.test(line)) {
      break;
    }
  }
  return globs;
}

describe('the path filter of the Tests workflow', () => {
  it.each(['ops/pi/tick.sh', 'ops/pi/poe-sync.service', 'tools/jewels-curate/pools.json', 'data/rare-jewels/tracked.json'])(
    'runs the gate for a change of %s',
    (file) => {
      const globs = codeGlobs(readText(REPO_ROOT, '.github/workflows/test.yml'));
      expect(globs.filter((glob) => path.posix.matchesGlob(file, glob))).not.toEqual([]);
    },
  );

  it('is read past comments, blank lines and each quote style, and no further than its list', () => {
    const workflow = "  code:\n    - 'a/**' # why\n    # a note\n\n    - \"b/**\"\n    - c/**\n  other:\n    - 'd/**'\n";
    expect(codeGlobs(workflow)).toEqual(['a/**', 'b/**', 'c/**']);
  });
});
