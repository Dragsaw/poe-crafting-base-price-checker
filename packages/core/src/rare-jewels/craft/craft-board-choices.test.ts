import type { RareJewelTrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import type { RareJewelFilter } from '../priced-triples.ts';
import { stashSearchTriples } from '../stash-search.ts';
import { seededRandom } from '../stash-search/seeded-random.ts';
import { smallPool } from '../stash-search/stash-test-support.ts';
import { pricedInput, triple } from '../test-support.ts';
import type { PricedEntry } from '../test-support.ts';
import { craftBoard } from './craft-board.ts';
import { craftChances } from './craft-chances.ts';

/** Every choice of the filters on small random lists, against a second reading of what the player asks for. */

const LIMIT = 1;
const FAR_ABOVE_THE_LIMIT = 1000;
const TAGS = ['bow', 'melee', 'totem'];
const PREFIXES = ['p0', 'p1', 'p2', 'p3'];
const SUFFIXES = ['s0', 's1', 's2', 's3'];

type Choice = Pick<RareJewelFilter, 'archetypeTags' | 'statIds'>;

const pairsOf = (ids: readonly string[]): (readonly [string, string])[] => ids.flatMap((left, at) => ids.slice(at + 1).map((right) => [left, right] as const));

const MODIFIERS = [...PREFIXES, ...SUFFIXES];
const CHOICES: readonly Choice[] = [[], ...TAGS.map((tag) => [tag]), ['bow', 'totem']].flatMap((archetypeTags) =>
  [[], ...MODIFIERS.map((statId) => [statId]), ...pairsOf(MODIFIERS)].map((statIds) => ({ archetypeTags, statIds })),
);

const SPLITS: readonly (readonly [string, string, string])[] = [
  ...pairsOf(PREFIXES).flatMap(([a, b]) => SUFFIXES.map((c) => [a, b, c] as const)),
  ...pairsOf(SUFFIXES).flatMap(([b, c]) => PREFIXES.map((a) => [a, b, c] as const)),
];

/** A short list with one build for each triple. The first triple has no price, so the type is always still being priced. */
function randomList(seed: number): readonly PricedEntry[] {
  const random = seededRandom(seed);
  return SPLITS.filter(() => random() < 0.12).map(([a, b, c], at): PricedEntry => {
    const entry: RareJewelTrackedEntry = triple('', { statIds: [a, b, c], archetypeTags: [TAGS[Math.floor(random() * TAGS.length)] ?? ''] });
    const roll = random();
    return at === 0 || roll < 0.4 ? [entry] : [entry, roll < 0.9 ? LIMIT / 10 : LIMIT * 5];
  });
}

const filledIn = (list: readonly PricedEntry[]): PricedEntry[] => list.map(([entry, priceDivine = FAR_ABOVE_THE_LIMIT]) => [entry, priceDivine]);

describe('craftBoard, every choice of a build and up to two modifiers', () => {
  const pool = smallPool(4, 4, { excludedPairs: [['p0', 's0'], ['p1', 'p2']] });
  const chancesOf = (list: readonly PricedEntry[]) => craftChances(pool, stashSearchTriples(pricedInput(list), 'Ruby'), LIMIT);

  /** Each choice that leaves a magic jewel with a chance, by these prices. */
  function choicesWithRow(list: readonly PricedEntry[]): Set<Choice> {
    const { singles, pairs } = chancesOf(list);
    const withChance = [...singles, ...pairs].filter(({ hit }) => hit.share > 0);
    const isOfBuild = (held: readonly string[], tags: readonly string[]): boolean =>
      tags.length === 0 || list.some(([entry]) => tags.some((tag) => entry.archetypeTags.includes(tag)) && held.every((statId) => new Set<string>(entry.statIds).has(statId)));
    return new Set(CHOICES.filter(({ archetypeTags, statIds }) => withChance.some(({ statIds: held }) => statIds.every((statId) => held.includes(statId)) && isOfBuild(held, archetypeTags))));
  }

  it('says that a type can have a row exactly when dear prices in place of the missing ones give it one', () => {
    const wrong: string[] = [];
    const seen = { possible: 0, impossible: 0 };
    for (let seed = 1; seed <= 20; seed++) {
      const list = randomList(seed);
      const [chances, possible] = [chancesOf(list), choicesWithRow(filledIn(list))];
      for (const choice of CHOICES) {
        const section = craftBoard(pricedInput(list, choice), [chances]).unfinished[0];
        seen[possible.has(choice) ? 'possible' : 'impossible'] += 1;
        if (section?.canHaveRow !== possible.has(choice)) {
          wrong.push(`list ${String(seed)}: ${[...choice.archetypeTags, ...choice.statIds].join(' ')}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    // Each answer must occur often, or the comparison proves nothing.
    expect(Math.min(seen.possible, seen.impossible)).toBeGreaterThan(500);
  });
});
