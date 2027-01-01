import { CatalogueStatsFileSchema, WeightsFileSchema } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { jewelPool } from '../jewel-pool.ts';
import type { JewelPool } from '../jewel-pool.ts';
import { searchPieces } from '../search-pieces.ts';
import { JACKPOT_LIMIT_DIVINE, stashSearches } from '../stash-search.ts';
import { readyOf, tripleAt } from './stash-test-support.ts';
import { groupTests, isMarkedBy, pieceTest } from './text-match.ts';

/** The rare jewels that the owner copied in the game on 2027-01-01, against the pool of patch 1.0. Nothing here reads live data. */

const HEADER = /^\{ (Prefix|Suffix) Modifier "([^"]+)" \(Tier: 1\)/;
const withoutRoll = (line: string): string => line.replaceAll(/\b\d+\(/g, '#(');

async function fixture(path: string): Promise<unknown> {
  const here = (import.meta as unknown as { readonly dirname: string }).dirname;
  // A non-literal specifier: the file sits outside this package's `rootDir`.
  const module = (await import(/* @vite-ignore */ `${here}/../../../../../test/fixtures/${path}`)) as { readonly default: unknown };
  return module.default;
}

/** The index in the pool of each modifier of the text, or -1. */
function heldBy(lines: readonly string[], { modifiers }: JewelPool): number[] {
  return lines.flatMap((header, at) => {
    const [, slot, name] = HEADER.exec(header) ?? [];
    const printed = withoutRoll(lines[at + 1] ?? '');
    return slot === undefined
      ? []
      : modifiers.findIndex(
          (modifier) =>
            modifier.slot === slot.toLowerCase() && modifier.affixName === name && modifier.wordings.some((wording) => withoutRoll(wording) === printed),
        );
  });
}

async function realJewel(name: string) {
  const text = String(await fixture(`jewels/${name}.txt?raw`)).replaceAll('\r\n', '\n');
  const pool = jewelPool('Emerald', {
    weights: WeightsFileSchema.parse(await fixture('jewel-weights.json')),
    stats: CatalogueStatsFileSchema.parse(await fixture('jewels/emerald-stats.json')),
    archetypes: [],
  });
  const lines = text.split('\n');
  const held = heldBy(lines, pool);
  return { text, lines, pool, held, statIds: held.map((index) => pool.modifiers[index]?.statId ?? 'not in the pool') };
}

/** The stat ids of each jewel, in the order of its text. */
const REAL_JEWELS = [
  { name: 'rare-emerald', expected: ['explicit.stat_2231156303', 'explicit.stat_427684353', 'explicit.stat_1238227257', 'explicit.stat_538241406'] },
  { name: 'rare-emerald-carrion-eye', expected: ['explicit.stat_859094198', 'explicit.stat_3556824919', 'explicit.stat_681332047'] },
  { name: 'rare-emerald-soul-shine', expected: ['explicit.stat_2487305362', 'explicit.stat_2250533757', 'explicit.stat_681332047'] },
  { name: 'rare-emerald-apocalypse-bliss', expected: ['explicit.stat_2487305362', 'explicit.stat_1303248024', 'explicit.stat_3544800472'] },
];

describe.each(REAL_JEWELS)('the real copied jewel $name', ({ name, expected }) => {
  it('holds only modifiers whose slot, name and wording the pool knows', async () => {
    const { statIds } = await realJewel(name);
    expect(statIds).toEqual(expected);
  });

  it('matches the pieces of its own modifiers, and no other piece', async () => {
    const { lines, pool, held } = await realJewel(name);
    const pieces = searchPieces(pool);
    const matched = pieces.filter(({ text }) => lines.some((line) => pieceTest(text)(line)));
    expect(matched.length).toBeGreaterThan(held.length);
    expect(matched).toEqual(pieces.filter(({ modifiers }) => modifiers.some((index) => held.includes(index))));
  });

  it('lights up for a triple that it holds, and not for one with another suffix', async () => {
    const { text, pool, statIds } = await realJewel(name);
    // The third modifier of each jewel is a suffix.
    const [a = '', b = '', c = ''] = statIds;
    const other = pool.modifiers.find(({ slot, statId }) => slot === 'suffix' && !statIds.includes(statId))?.statId ?? '';
    const isLitFor = (...triple: readonly string[]): boolean => {
      const { jackpot } = stashSearches(pool, [tripleAt(triple.join(' '), JACKPOT_LIMIT_DIVINE)], 1);
      return isMarkedBy(groupTests(readyOf(jackpot).text), text);
    };
    expect([isLitFor(a, b, c), isLitFor(a, b, other)]).toEqual([true, false]);
  });
});
