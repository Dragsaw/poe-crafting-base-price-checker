import nodePath from 'node:path';

import { build, type Plugin, type Rolldown } from 'vite';
import { afterEach, expect, it, vi } from 'vitest';

import jewelPools from '../../packages/web/src/rare-jewels/stash-search/jewel-pools.json' with { type: 'json' };

const CONFIG = nodePath.resolve(import.meta.dirname, '../../packages/web/vite.config.ts');
const RARE_JEWELS_LITERAL = 'rare-jewel-3mod';
/** The start of the name of the one worker, for the stash searches and the chances (AD-53, AD-54). */
const STASH_WORKER = 'stash-search.worker';
/** The longest plain affix name of the jewel pools. It comes from the file, so a new pool needs no change here. */
const [POOL_LITERAL = 'no plain name'] = Object.values(jewelPools)
  .flatMap(({ modifiers }) => modifiers.map(({ affixName }) => affixName))
  .filter((name) => /^[A-Za-z]+$/.test(name))
  .toSorted((a, b) => b.length - a.length);
/** The Rare Jewels folder of any package: `contracts` and `core` have one too (AD-44). */
const RARE_JEWELS_SOURCE = /\/packages\/([^/]+)\/src\/rare-jewels\//;
/** The mode itself. Its styles count too: they leave no code in a chunk, so only the import shows them. */
const MODE_SOURCE = /\/packages\/web\/src\/rare-jewels\//;
/** The start of the path of each published file of the mode (AD-50). */
const RARE_JEWELS_PATH = 'rare-jewels/';

interface Built {
  readonly chunks: readonly Rolldown.OutputChunk[];
  readonly html: string;
  /** The other files of the build, and the code of a worker among them. */
  readonly assets: readonly Rolldown.OutputAsset[];
  /** Each module outside the mode that imports a module of it, statically or not, under `packages/web/src/`. */
  readonly modeImporters: readonly string[];
}

afterEach(() => {
  vi.unstubAllEnvs();
});

const slashed = (id: string): string => id.replaceAll('\\', '/');
const isMode = (id: string): boolean => MODE_SOURCE.test(slashed(id));

/** The build of `pnpm build`, in memory. Vitest sets `NODE_ENV` to `test`, which Vite would keep. */
async function builtPage(): Promise<Built> {
  vi.stubEnv('NODE_ENV', 'production');
  const modeImporters = new Set<string>();
  const readImporters: Plugin = {
    name: 'read-mode-importers',
    moduleParsed({ id, importedIds, dynamicallyImportedIds }) {
      if (!isMode(id) && [...importedIds, ...dynamicallyImportedIds].some((other) => isMode(other))) {
        modeImporters.add(slashed(id).replace(/^.*\/packages\/web\/src\//, ''));
      }
    },
  };
  const output = await build({ configFile: CONFIG, logLevel: 'silent', build: { write: false }, plugins: [readImporters] });
  const files = (Array.isArray(output) ? output : [output]).flatMap((result) => ('output' in result ? result.output : []));
  const page = files.find((file) => file.fileName === 'index.html');
  return {
    chunks: files.filter((file) => file.type === 'chunk'),
    assets: files.filter((file) => file.type === 'asset'),
    html: page?.type === 'asset' ? String(page.source) : '',
    modeImporters: [...modeImporters],
  };
}

/** The entry chunk and every chunk it reaches through static imports: what the page loads at `/`. */
function staticScript(chunks: readonly Rolldown.OutputChunk[]): Set<Rolldown.OutputChunk> {
  const reached = new Set<Rolldown.OutputChunk>();
  const reach = (chunk: Rolldown.OutputChunk): void => {
    if (reached.has(chunk)) {
      return;
    }
    reached.add(chunk);
    for (const other of chunks) {
      if (chunk.imports.includes(other.fileName)) {
        reach(other);
      }
    }
  };
  for (const chunk of chunks) {
    if (chunk.isEntry) {
      reach(chunk);
    }
  }
  return reached;
}

/** The packages whose `rare-jewels/` folder left code in the chunk. The package indexes name every module, so a name alone does not count. */
const rareJewelsPackages = (chunk: Rolldown.OutputChunk): string[] =>
  Object.entries(chunk.modules).flatMap(([id, { renderedLength }]) => (renderedLength > 0 ? (RARE_JEWELS_SOURCE.exec(slashed(id))?.[1] ?? []) : []));

const hasRareJewels = (chunk: Rolldown.OutputChunk): boolean =>
  chunk.code.includes(RARE_JEWELS_LITERAL) || chunk.code.includes(RARE_JEWELS_PATH) || rareJewelsPackages(chunk).length > 0;

it('keeps Rare Jewels out of what Crafting Bases loads (INV-16)', async () => {
  const { chunks, html, assets, modeImporters } = await builtPage();
  const loaded = staticScript(chunks);
  expect(loaded.size).toBeGreaterThan(0);
  expect(chunks.filter((chunk) => loaded.has(chunk) && hasRareJewels(chunk)).map((chunk) => chunk.fileName)).toEqual([]);
  const entry = chunks.find((chunk) => chunk.isEntry);
  expect(html).toContain(entry?.fileName);
  expect(html).not.toContain(RARE_JEWELS_PATH);
  expect(chunks.filter((chunk) => !loaded.has(chunk) && html.includes(chunk.fileName)).map((chunk) => chunk.fileName)).toEqual([]);
  expect(modeImporters).toEqual(['mode/PageRouter.tsx']);
  // Without these, each search above could pass on something that no chunk holds.
  const lazy = chunks.filter((chunk) => !loaded.has(chunk));
  expect(lazy.some((chunk) => chunk.code.includes(RARE_JEWELS_LITERAL))).toBe(true);
  expect(lazy.some((chunk) => chunk.code.includes(RARE_JEWELS_PATH))).toBe(true);
  expect(new Set(lazy.flatMap((chunk) => rareJewelsPackages(chunk)))).toEqual(new Set(['contracts', 'core', 'web']));
  const workers = assets.filter(({ fileName }) => fileName.includes(STASH_WORKER));
  expect(workers.map(({ source }) => String(source).includes(POOL_LITERAL))).toEqual([true]);
  // The pool belongs to the worker alone. The mode's own chunk names the worker and must not hold the pool.
  expect(chunks.filter(({ code }) => code.includes(POOL_LITERAL)).map((chunk) => chunk.fileName)).toEqual([]);
  const mentions = chunks.filter(({ code }) => code.includes(STASH_WORKER));
  expect(mentions.map((chunk) => loaded.has(chunk))).toEqual([false]);
  // One place starts a worker, for both kinds of request.
  expect(chunks.flatMap(({ code }) => code.match(/new Worker\(/g) ?? [])).toHaveLength(1);
  expect(html).not.toContain(STASH_WORKER);
}, 120_000);
