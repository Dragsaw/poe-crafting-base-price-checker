import nodePath from 'node:path';

import { build, type Rolldown } from 'vite';
import { expect, it } from 'vitest';

const CONFIG = nodePath.resolve(import.meta.dirname, '../../packages/web/vite.config.ts');
const RARE_JEWELS_LITERAL = 'rare-jewel-3mod';
const RARE_JEWELS_SOURCE = '/packages/web/src/rare-jewels/';

async function builtChunks(): Promise<Rolldown.OutputChunk[]> {
  const output = await build({ configFile: CONFIG, logLevel: 'silent', build: { write: false } });
  const files = (Array.isArray(output) ? output : [output]).flatMap((result) => ('output' in result ? result.output : []));
  return files.filter((file) => file.type === 'chunk');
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
  chunk.code.includes(RARE_JEWELS_LITERAL) || chunk.moduleIds.some((id) => id.replaceAll('\\', '/').includes(RARE_JEWELS_SOURCE));

it('keeps Rare Jewels out of the script that Crafting Bases loads (INV-16)', async () => {
  const chunks = await builtChunks();
  const loaded = staticScript(chunks);
  expect(loaded.size).toBeGreaterThan(0);
  expect(chunks.filter((chunk) => loaded.has(chunk) && hasRareJewels(chunk)).map((chunk) => chunk.fileName)).toEqual([]);
  // Without this the search above could pass on a literal that no chunk holds.
  expect(chunks.some((chunk) => !loaded.has(chunk) && chunk.code.includes(RARE_JEWELS_LITERAL))).toBe(true);
}, 120_000);
