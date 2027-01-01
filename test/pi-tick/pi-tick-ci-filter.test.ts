import { existsSync } from 'node:fs';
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
  // A test reads each of these, so a change of one alone can fail the gate of `deploy.yml`.
  it.each([
    'ops/pi/tick.sh',
    'ops/pi/poe-sync.service',
    'tools/jewels-curate/pools.json',
    'data/rare-jewels/tracked.json',
    'packages/web/src/rare-jewels/stash-search/jewel-pools.json',
    'packages/web/src/rare-jewels/stash-search/stash-search.css',
    'packages/web/index.html',
    'packages/advisor/fixtures/magic-jewel.txt',
    'test/fixtures/frozen-data/weights.json',
    'fixtures/poe2scout-currencies.json',
    'docs/stories/deferred-work.md',
    'docs/stories/sprint-status.yaml',
    'docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md',
    'docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md',
    'docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md',
    'docs/initiative-rare-jewels/seed/jev-curation-report.md',
  ])('runs the gate for a change of %s', (file) => {
    expect(existsSync(path.join(REPO_ROOT, file)), `${file} moved: correct this list and the globs of test.yml`).toBe(true);
    const globs = codeGlobs(readText(REPO_ROOT, '.github/workflows/test.yml'));
    expect(globs.filter((glob) => path.posix.matchesGlob(file, glob))).not.toEqual([]);
  });

  it('is read past comments, blank lines and each quote style, and no further than its list', () => {
    const workflow = "  code:\n    - 'a/**' # why\n    # a note\n\n    - \"b/**\"\n    - c/**\n  other:\n    - 'd/**'\n";
    expect(codeGlobs(workflow)).toEqual(['a/**', 'b/**', 'c/**']);
  });
});
