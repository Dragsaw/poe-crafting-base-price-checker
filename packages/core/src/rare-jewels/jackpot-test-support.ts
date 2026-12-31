import type { DatasetEntry, PriceState, RareJewelArchetype, RareJewelTrackedEntry, RareJewelType, WeightsFile } from '@poe/contracts';

import { priced } from '../rank/test-support.ts';
import type { RareJewelFilter, RareJewelInput } from './priced-triples.ts';
import { inputOf, publishedAs, stat, triple } from './test-support.ts';

const PREFIXES = 'abcdefgh';
const SUFFIXES = 'stuvwxyz';

const statsOf = (letters: string): string[] => letters.split('').map((letter) => stat(letter));

const archetype = (id: string, jewelType: RareJewelType): RareJewelArchetype => ({
  id,
  name: id,
  jewelType,
  summary: '',
  prefixStatIds: statsOf(PREFIXES),
  suffixStatIds: statsOf(SUFFIXES),
});

/** Pools that make `a` to `h` a prefix and `s` to `z` a suffix. */
const ARCHETYPES = [archetype('melee', 'Ruby'), archetype('bow', 'Emerald')];

/** A tracked triple, and its dataset entry unless no sync has seen it. */
export type PublishedTriple = readonly [entry: RareJewelTrackedEntry, published?: DatasetEntry];

/** `undefined`: the dataset does not hold the triple. */
export type State = number | PriceState | undefined;

export const EMPTY: PriceState = { state: 'no-listings' };

function published(entry: RareJewelTrackedEntry, state: State): PublishedTriple {
  return state === undefined ? [entry] : [entry, publishedAs(entry, typeof state === 'number' ? priced(state) : state)];
}

/** The four triples of `p1 p2 s1 s2`; each state belongs to the triple that leaves out the letter of its index. */
export function setOf(letters: string, states: readonly State[], over: Partial<RareJewelTrackedEntry> = {}): PublishedTriple[] {
  return letters.split('').map((leftOut, index) => {
    const split = index < 2 ? '1P+2S' : '2P+1S';
    return published(triple(letters.replace(leftOut, ''), { split, ...over }), states[index]);
  });
}

export function jackpotInput(
  triples: readonly PublishedTriple[],
  { filter, weights }: { readonly filter?: Partial<RareJewelFilter>; readonly weights?: WeightsFile } = {},
): RareJewelInput {
  const input = inputOf(
    triples.map(([entry]) => entry),
    triples.flatMap(([, dataset]) => (dataset === undefined ? [] : [dataset])),
    filter,
  );
  return { ...input, tracked: { ...input.tracked, archetypes: ARCHETYPES }, ...(weights !== undefined && { weights }) };
}
