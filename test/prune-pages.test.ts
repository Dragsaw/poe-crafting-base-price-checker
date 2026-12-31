import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { ALLOWLIST, prunePages } from '../tools/prune-pages.mjs';

const byCodeUnit = (a: string, b: string): number => Number(a > b) - Number(a < b);

// The allowlist equals both descriptor sets: asserted in `packages/web/src/load/prune-allowlist.test.ts`,
// which can import the web package. This file covers what the step does to a `dist` tree.

const scratch: string[] = [];

afterEach(() => {
  for (const directory of scratch.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function tree(files: readonly string[]): string {
  const directory = mkdtempSync(nodePath.join(tmpdir(), 'prune-pages-'));
  scratch.push(directory);
  for (const file of files) {
    const full = nodePath.join(directory, ...file.split('/'));
    mkdirSync(nodePath.dirname(full), { recursive: true });
    writeFileSync(full, '{}');
  }
  return directory;
}

function filesUnder(directory: string): string[] {
  const out: string[] = [];
  const walk = (current: string): void => {
    const entries = readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = nodePath.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        out.push(nodePath.relative(directory, full).split(nodePath.sep).join('/'));
      }
    }
  };
  walk(directory);
  return out.toSorted(byCodeUnit);
}

const PUBLISHED: string[] = ALLOWLIST.map((entry: { readonly path: string }) => entry.path);
const RARE_JEWELS = new Set(['rare-jewels/tracked.json', 'rare-jewels/dataset.json', 'rare-jewels/sync-report.json']);
const OPTIONAL = new Set(['sync-report.json', 'weights.json', 'recipes.json', ...RARE_JEWELS]);
const UNFETCHED = [
  'rare-jewels/sync-progress.json',
  'sync-progress.json',
  'currencies.json',
  'catalogue/items.json',
  'catalogue/filters.json',
  'catalogue/static.json',
];
const BUNDLE = ['index.html', 'assets/index-abc123.js', 'assets/index-abc123.css'];

describe('the allowlist', () => {
  it('holds ten paths, four required and six tolerable, and no file that no mode fetches', () => {
    expect(PUBLISHED).toHaveLength(10);
    expect(new Set(PUBLISHED).isDisjointFrom(new Set(UNFETCHED))).toBe(true);
    expect(ALLOWLIST.filter((entry: { readonly required: boolean }) => !entry.required).map((entry: { readonly path: string }) => entry.path)).toEqual([...OPTIONAL]);
  });
});

describe('prunePages', () => {
  it('keeps the bundle and the published artifacts, and deletes every other data/ file, the rare-jewels progress file included', () => {
    const data = tree([...PUBLISHED, ...UNFETCHED]);
    const distribution = tree([...BUNDLE, ...PUBLISHED, ...UNFETCHED]);
    const result = prunePages(distribution, data);
    expect(filesUnder(distribution)).toEqual([...BUNDLE, ...PUBLISHED].toSorted(byCodeUnit));
    expect(result.removed.toSorted(byCodeUnit)).toEqual([...UNFETCHED].toSorted(byCodeUnit));
    expect(result.kept).toEqual(PUBLISHED);
  });

  it('removes a directory the prune leaves empty', () => {
    const data = tree([...PUBLISHED, 'extra/deep/file.json']);
    const distribution = tree([...BUNDLE, ...PUBLISHED, 'extra/deep/file.json']);
    prunePages(distribution, data);
    expect(readdirSync(distribution).toSorted(byCodeUnit)).toEqual(['assets', 'catalogue', 'index.html', 'rare-jewels', ...PUBLISHED.filter((p) => !p.includes('/'))].toSorted(byCodeUnit));
  });

  it('passes with no rare-jewels file, and leaves no empty directory for them', () => {
    const present = PUBLISHED.filter((path) => !RARE_JEWELS.has(path));
    const data = tree([...present, 'rare-jewels/sync-progress.json']);
    const distribution = tree([...BUNDLE, ...present, 'rare-jewels/sync-progress.json']);
    expect(prunePages(distribution, data).kept).toEqual(present);
    expect(existsSync(nodePath.join(distribution, 'rare-jewels'))).toBe(false);
  });

  it('tolerates every absent-tolerable artifact being missing', () => {
    const present = PUBLISHED.filter((path) => !OPTIONAL.has(path));
    const data = tree(present);
    const distribution = tree([...BUNDLE, ...present]);
    expect(prunePages(distribution, data).kept).toEqual(present);
  });

  it.each(['dataset.json', 'tracked.json', 'config.json', 'catalogue/stats.json'])(
    'fails loudly, naming it, when required %s is missing',
    (missing) => {
      const present = PUBLISHED.filter((path) => path !== missing);
      const data = tree(present);
      const distribution = tree([...BUNDLE, ...present]);
      expect(() => prunePages(distribution, data)).toThrow(missing);
    },
  );

  it('fails when there is no build output', () => {
    const data = tree(PUBLISHED);
    expect(() => prunePages(nodePath.join(data, 'no-such-dist'), data)).toThrow(/no build output/);
  });
});

describe('the CLI and the build script', () => {
  const SCRIPT = fileURLToPath(new URL('../tools/prune-pages.mjs', import.meta.url));
  const ROOT_MANIFEST = fileURLToPath(new URL('../package.json', import.meta.url));

  /** A temp repo root: `tools/prune-pages.mjs`, `data/`, and `packages/web/dist` as `vite build` leaves it. */
  function repository(dataFiles: readonly string[]): { readonly root: string; readonly script: string; readonly dist: string } {
    const root = tree([
      ...dataFiles.map((file) => `data/${file}`),
      ...BUNDLE.map((file) => `packages/web/dist/${file}`),
      ...dataFiles.map((file) => `packages/web/dist/${file}`),
    ]);
    const script = nodePath.join(root, 'tools', 'prune-pages.mjs');
    mkdirSync(nodePath.dirname(script), { recursive: true });
    copyFileSync(SCRIPT, script);
    return { root, script, dist: nodePath.join(root, 'packages', 'web', 'dist') };
  }

  it('prunes packages/web/dist when run directly', () => {
    const { script, dist } = repository([...PUBLISHED, 'sync-progress.json']);
    execFileSync(process.execPath, [script], { stdio: 'pipe' });
    expect(existsSync(nodePath.join(dist, 'sync-progress.json'))).toBe(false);
    expect(filesUnder(dist)).toEqual([...BUNDLE, ...PUBLISHED].toSorted(byCodeUnit));
  });

  it('exits non-zero when a required artifact is missing', () => {
    const { script } = repository([...PUBLISHED.filter((path) => path !== 'tracked.json'), 'sync-progress.json']);
    expect(() => execFileSync(process.execPath, [script], { stdio: 'pipe' })).toThrow(/tracked\.json/);
  });

  it('runs the prune after vite build in `pnpm build`', () => {
    const manifest = JSON.parse(readFileSync(ROOT_MANIFEST, 'utf8')) as { readonly scripts: Record<string, string> };
    expect(manifest.scripts['build']).toMatch(/&& node tools\/prune-pages\.mjs$/);
  });
});
