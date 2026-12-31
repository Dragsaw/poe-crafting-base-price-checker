import nodePath from 'node:path';

import { build, type Rolldown } from 'vite';
import { afterEach, expect, it, vi } from 'vitest';

const CONFIG = nodePath.resolve(import.meta.dirname, '../../packages/web/vite.config.ts');
const RARE_JEWELS_LITERAL = 'rare-jewel-3mod';
/** The Rare Jewels folder of any package: `contracts` and `core` have one too (AD-44). */
const RARE_JEWELS_SOURCE = /\/packages\/[^/]+\/src\/rare-jewels\//;

interface Built {
  readonly chunks: readonly Rolldown.OutputChunk[];
  readonly html: string;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

/** The build of `pnpm build`, in memory. Vitest sets `NODE_ENV` to `test`, which Vite would keep. */
async function builtPage(): Promise<Built> {
  vi.stubEnv('NODE_ENV', 'production');
  const output = await build({ configFile: CONFIG, logLevel: 'silent', build: { write: false } });
  const files = (Array.isArray(output) ? output : [output]).flatMap((result) => ('output' in result ? result.output : []));
  const page = files.find((file) => file.fileName === 'index.html');
  return { chunks: files.filter((file) => file.type === 'chunk'), html: page?.type === 'asset' ? String(page.source) : '' };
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

const hasRareJewels = (chunk: Rolldown.OutputChunk): boolean =>
  chunk.code.includes(RARE_JEWELS_LITERAL) ||
  // The package indexes name every module, so only one that left code in the chunk counts.
  Object.entries(chunk.modules).some(([id, { renderedLength }]) => renderedLength > 0 && RARE_JEWELS_SOURCE.test(id.replaceAll('\\', '/')));

it('keeps Rare Jewels out of the script that Crafting Bases loads (INV-16)', async () => {
  const { chunks, html } = await builtPage();
  const loaded = staticScript(chunks);
  expect(loaded.size).toBeGreaterThan(0);
  expect(chunks.filter((chunk) => loaded.has(chunk) && hasRareJewels(chunk)).map((chunk) => chunk.fileName)).toEqual([]);
  const entry = chunks.find((chunk) => chunk.isEntry);
  expect(html).toContain(entry?.fileName);
  expect(chunks.filter((chunk) => !loaded.has(chunk) && html.includes(chunk.fileName)).map((chunk) => chunk.fileName)).toEqual([]);
  // Without this the search above could pass on a literal that no chunk holds.
  expect(chunks.some((chunk) => !loaded.has(chunk) && chunk.code.includes(RARE_JEWELS_LITERAL))).toBe(true);
}, 120_000);
