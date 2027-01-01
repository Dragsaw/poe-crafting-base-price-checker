import { CatalogueStatsFileSchema, DatasetFileSchema, RareJewelTrackedFileSchema, WeightsFileSchema } from '@poe/contracts';
import type { RareJewelType, StatCatalogue } from '@poe/contracts';

import { jewelPool } from '../jewel-pool.ts';
import type { JewelPool, JewelPoolModifier, JewelPoolSources } from '../jewel-pool.ts';
import type { RareJewelInput } from '../priced-triples.ts';
import { stashSearchTriples } from '../stash-search.ts';
import type { StashSearch, StashSearchTriple } from '../stash-search.ts';
import { seededRandom } from './seeded-random.ts';

export const JEWEL_TYPES: readonly RareJewelType[] = ['Ruby', 'Emerald', 'Sapphire'];

const WORDS = ['Zorbing', 'Quilting', 'Fencing', 'Juggling', 'Waxwork', 'Knitting', 'Plumbing', 'Hexagon', 'Vintage', 'Pyjamas', 'Oblique', 'Mustard'];

const modifierOf = (slot: JewelPoolModifier['slot'], index: number, word: string): JewelPoolModifier => ({
  slot,
  statId: `${slot === 'prefix' ? 'p' : 's'}${String(index)}`,
  affixName: `Name ${String(index)}`,
  wordings: [`9(8-12)% increased ${word}`],
});

/** A pool of `p0`, `p1`, ... and `s0`, `s1`, ..., each with a stat line of its own. */
export function smallPool(prefixCount: number, suffixCount: number, over: Partial<JewelPool> = {}): JewelPool {
  return {
    jewelType: 'Ruby',
    modifiers: [
      ...WORDS.slice(0, prefixCount).map((word, index) => modifierOf('prefix', index, word)),
      ...WORDS.slice(prefixCount, prefixCount + suffixCount).map((word, index) => modifierOf('suffix', index, word)),
    ],
    excludedPairs: [],
    ...over,
  };
}

/** `'p0 p1 s0'` at a price; without one the triple is unpriced. */
export function tripleAt(stats: string, priceDivine?: number): StashSearchTriple {
  return { entryKey: stats, statIds: stats.split(' '), ...(priceDivine !== undefined && { priceDivine }) };
}

/** Throws on a search without a text, so that a test reads its counts without a branch. */
export function readyOf(search: StashSearch): Extract<StashSearch, { state: 'ready' }> {
  if (search.state !== 'ready') {
    throw new Error(`the search has no text: ${search.state}`);
  }
  return search;
}

export const catalogueOf = (texts: Readonly<Record<string, string>>): StatCatalogue => ({
  result: [{ id: 'explicit', label: 'Explicit', entries: Object.entries(texts).map(([id, text]) => ({ id, text })) }],
});

interface Committed {
  readonly sources: JewelPoolSources;
  readonly input: RareJewelInput;
}

async function committedJson(path: string): Promise<unknown> {
  const here = (import.meta as unknown as { readonly dirname: string }).dirname;
  // A non-literal specifier: the file sits outside this package's `rootDir`.
  const module = (await import(/* @vite-ignore */ `${here}/../../../../../data/${path}`)) as { readonly default: unknown };
  return module.default;
}

/** The committed files, for `*.data.test.ts` only. */
export async function committed(): Promise<Committed> {
  const tracked = RareJewelTrackedFileSchema.parse(await committedJson('rare-jewels/tracked.json'));
  const dataset = DatasetFileSchema.parse(await committedJson('rare-jewels/dataset.json'));
  const weights = WeightsFileSchema.parse(await committedJson('weights.json'));
  const stats = CatalogueStatsFileSchema.parse(await committedJson('catalogue/stats.json'));
  return {
    sources: { weights, archetypes: tracked.archetypes, stats },
    input: {
      tracked,
      dataset: dataset.entries,
      activeLeague: dataset.league,
      now: dataset.generatedAt,
      filter: { archetypeTags: [], statIds: [], threshold: 1 },
    },
  };
}

/** The committed triples with INVENTED prices, spread like the Emerald prices of 2027-01-01, so no sync can change a test. */
export function inventedTriples({ input }: Committed, jewelType: RareJewelType): readonly StashSearchTriple[] {
  const random = seededRandom(1);
  return stashSearchTriples(input, jewelType).map((triple) => ({ ...triple, priceDivine: 0.05 * (1 / (1 - random())) ** 1.3 }));
}

export const committedPool = ({ sources }: Committed, jewelType: RareJewelType): JewelPool => jewelPool(jewelType, sources);
