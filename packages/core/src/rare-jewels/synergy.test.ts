import { PUBLISHED_MINIMUM_DIVINE } from '@poe/contracts';
import type { DatasetEntry, RareJewelTrackedEntry, WeightsFile } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { line, pools, tier, weightsOf } from '../cross-file/test-support.ts';
import { observation, OLD_LEAGUE, permute, priced } from '../rank/test-support.ts';
import { rankRareJewels } from './leaderboard.ts';
import type { RareJewelInput } from './priced-triples.ts';
// eslint-disable-next-line unicorn/name-replacements -- AD-49 fixes this name.
import { summariseModSynergy } from './synergy.ts';
import type { RareJewelSynergyAnchor } from './synergy.ts';
import { inputOf, keyOf, pricedInput, pruned, publishedAs, stat, triple } from './test-support.ts';
import type { PricedEntry } from './test-support.ts';

const ABC = triple('abc');
const ABD = triple('abd');
const ABE = triple('abe');

const singleKey = (letter: string, jewelType = 'Ruby'): string => JSON.stringify([jewelType, stat(letter)]);
const pairKey = (left: string, right: string): string => JSON.stringify(['Ruby', stat(left), stat(right)]);

function anchorIn<A extends RareJewelSynergyAnchor>(anchors: readonly A[], anchorKey: string): A {
  const found = anchors.find((anchor) => anchor.anchorKey === anchorKey);
  if (found === undefined) {
    throw new Error(`no anchor ${anchorKey}`);
  }
  return found;
}

const orderOf = (anchors: readonly RareJewelSynergyAnchor[], ...among: readonly string[]): string[] =>
  anchors.map(({ anchorKey }) => anchorKey).filter((key) => among.includes(key));

/** `count` triples that share only the modifier `letter`, the first ones at the given prices and the rest at 1 Divine. */
function around(letter: string, count: number, prices: readonly number[]): PricedEntry[] {
  return Array.from({ length: count }, (_, index): PricedEntry => {
    const [a, b] = [`${letter}_${String(index)}_x`, `${letter}_${String(index)}_y`];
    return [triple('', { statIds: [stat(letter), stat(a), stat(b)] }), prices[index] ?? 1];
  });
}

describe('summariseModSynergy: figures', () => {
  const example = pricedInput([...around('A', 40, [8, 12]), ...around('B', 40, Array.from({ length: 30 }, () => 5))], { threshold: 2 });
  const [A, B] = [singleKey('A'), singleKey('B')];

  it('gives the figures and both orders of the PRD example', () => {
    const { singles } = summariseModSynergy(example);
    expect(anchorIn(singles, A)).toStrictEqual({
      anchorKey: A,
      jewelType: 'Ruby',
      statIds: [stat('A')],
      pricedCount: 40,
      qualifyingCount: 2,
      hitRate: 0.05,
      medianDivine: 10,
      maxDivine: 12,
      maxTrust: { verdict: 'current', reasons: [] },
      isMedianRough: false,
    });
    expect(anchorIn(singles, B)).toMatchObject({ pricedCount: 40, qualifyingCount: 30, hitRate: 0.75, medianDivine: 5, maxDivine: 5 });
    expect(singles.slice(0, 2).map(({ anchorKey }) => anchorKey)).toEqual([A, B]);
    expect(summariseModSynergy(example, 'median')).toEqual(summariseModSynergy(example));
    expect(summariseModSynergy(example, 'count').singles.slice(0, 2).map(({ anchorKey }) => anchorKey)).toEqual([B, A]);
  });

  it('takes the middle price of an odd count, whatever the input order', () => {
    const { pairs } = summariseModSynergy(pricedInput([[ABC, 10], [ABD, 2], [triple('abe'), 3]]));
    expect(anchorIn(pairs, pairKey('a', 'b'))).toMatchObject({ medianDivine: 3, maxDivine: 10 });
  });

  it('counts a price at the published minimum as priced (E04-REQ-10)', () => {
    const { pairs } = summariseModSynergy(pricedInput([[ABC, PUBLISHED_MINIMUM_DIVINE], [ABD, 5]]));
    expect(anchorIn(pairs, pairKey('a', 'b'))).toMatchObject({ pricedCount: 2, qualifyingCount: 2 });
  });

  it('keeps an anchor without a priced triple, with no figure (INV-8)', () => {
    const { singles, pairs } = summariseModSynergy(pricedInput([[ABC]]));
    expect([singles.length, pairs.length]).toEqual([3, 3]);
    expect(pairs[0]).toStrictEqual({
      anchorKey: pairKey('a', 'b'),
      jewelType: 'Ruby',
      statIds: [stat('a'), stat('b')],
      pricedCount: 0,
      qualifyingCount: 0,
      isMedianRough: false,
      topCompletions: [],
    });
  });

  it('gives a hit rate of 0 and no median or maximum when every price is below the threshold', () => {
    const { singles } = summariseModSynergy(pricedInput([[ABC, 1]], { threshold: 2 }));
    expect(singles[0]).toStrictEqual({
      anchorKey: singleKey('a'),
      jewelType: 'Ruby',
      statIds: [stat('a')],
      pricedCount: 1,
      qualifyingCount: 0,
      hitRate: 0,
      isMedianRough: false,
    });
  });

  it('counts 0 Divine as a price that qualifies only at threshold 0', () => {
    expect(summariseModSynergy(pricedInput([[ABC, 0]])).singles[0]).toMatchObject({ pricedCount: 1, qualifyingCount: 1, hitRate: 1, medianDivine: 0, maxDivine: 0 });
    const above = summariseModSynergy(pricedInput([[ABC, 0]], { threshold: 0.25 })).singles[0];
    expect(above).toMatchObject({ pricedCount: 1, qualifyingCount: 0, hitRate: 0 });
    expect(above).not.toHaveProperty('medianDivine');
  });

  it('gives a price or an empty search of another league to no count', () => {
    const dataset = [
      publishedAs(ABC, priced(50, OLD_LEAGUE)),
      publishedAs(ABD, { state: 'no-listings' }, { lastSearchLeague: OLD_LEAGUE }),
    ];
    expect(anchorIn(summariseModSynergy(inputOf([ABC, ABD], dataset)).pairs, pairKey('a', 'b'))).toMatchObject({ pricedCount: 0, qualifyingCount: 0 });
  });

  it('leaves a pruned triple out of every anchor (INV-19)', () => {
    const { singles, pairs } = summariseModSynergy(pricedInput([[pruned('abc'), 99], [ABD, 1]]));
    expect(singles.map(({ statIds }) => statIds)).toEqual([[stat('a')], [stat('b')], [stat('d')]]);
    expect(anchorIn(pairs, pairKey('a', 'b'))).toMatchObject({ pricedCount: 1, maxDivine: 1 });
  });
});

describe('summariseModSynergy: anchors', () => {
  it('gives one modifier of two jewel types two anchors', () => {
    const { singles } = summariseModSynergy(pricedInput([[ABC, 1], [triple('abc', { jewelType: 'Emerald' }), 4]]));
    expect(anchorIn(singles, singleKey('a'))).toMatchObject({ jewelType: 'Ruby', pricedCount: 1, maxDivine: 1 });
    expect(anchorIn(singles, singleKey('a', 'Emerald'))).toMatchObject({ jewelType: 'Emerald', pricedCount: 1, maxDivine: 4 });
    expect(singles).toHaveLength(6);
  });

  it('selects the triples by jewel type and by any chosen archetype', () => {
    const items: PricedEntry[] = [
      [triple('abc', { archetypeTags: ['fire'] }), 1],
      [triple('abd', { archetypeTags: ['cold'] }), 2],
      [triple('abe', { archetypeTags: ['minion'] }), 3],
      [triple('abf', { jewelType: 'Emerald', archetypeTags: ['fire'] }), 4],
    ];
    const { pairs } = summariseModSynergy(pricedInput(items, { jewelType: 'Ruby', archetypeTags: ['fire', 'cold'] }));
    expect(anchorIn(pairs, pairKey('a', 'b'))).toMatchObject({ pricedCount: 2, maxDivine: 2 });
    expect(new Set(pairs.map(({ jewelType }) => jewelType))).toEqual(new Set(['Ruby']));
  });

  it('selects the anchors that hold every chosen modifier, and never narrows their triples', () => {
    const items: PricedEntry[] = [[ABC, 1], [ABD, 2], [triple('acd'), 3]];
    const one = summariseModSynergy(pricedInput(items, { statIds: [stat('a')] }));
    expect(one.singles.map(({ statIds }) => statIds)).toEqual([[stat('a')]]);
    expect(orderOf(one.pairs, pairKey('a', 'b'), pairKey('a', 'c'), pairKey('a', 'd'))).toHaveLength(one.pairs.length);

    const two = summariseModSynergy(pricedInput(items, { statIds: [stat('b'), stat('a')] }));
    expect(two.singles).toEqual([]);
    expect(two.pairs).toMatchObject([{ anchorKey: pairKey('a', 'b'), pricedCount: 2 }]);

    expect(summariseModSynergy(pricedInput(items, { statIds: [stat('a'), stat('b'), stat('c')] }))).toEqual({ singles: [], pairs: [] });
  });

  it('gives a pair its three best qualifying completions, by price and then stat id', () => {
    const items: PricedEntry[] = [[triple('abh'), 1], [triple('abg'), 4], [triple('abf'), 6], [triple('abe'), 6], [ABD, 9], [ABC, 5]];
    const input = pricedInput(items, { threshold: 2 });
    const { topCompletions, qualifyingCount } = anchorIn(summariseModSynergy(input).pairs, pairKey('a', 'b'));
    const trust = { verdict: 'current', reasons: [] };
    expect(qualifyingCount).toBe(5);
    expect(topCompletions).toStrictEqual([
      { statId: stat('d'), entryKey: keyOf(ABD), priceDivine: 9, trust },
      { statId: stat('e'), entryKey: keyOf(triple('abe')), priceDivine: 6, trust },
      { statId: stat('f'), entryKey: keyOf(triple('abf')), priceDivine: 6, trust },
    ]);
  });

  it('carries the trust of the observed price on a completion (AD-10)', () => {
    const thin = publishedAs(ABC, { state: 'priced', observation: { ...observation(3), sampleSize: 1 } });
    const [completion] = anchorIn(summariseModSynergy(inputOf([ABC], [thin])).pairs, pairKey('b', 'c')).topCompletions;
    expect(completion).toMatchObject({ statId: stat('a'), trust: { verdict: 'rough', reasons: [{ kind: 'thin', listings: 1 }] } });
  });

  it.each([NaN, -1])('refuses the threshold %d', (threshold) => {
    expect(() => summariseModSynergy(pricedInput([[ABC, 1]], { threshold }))).toThrow(RangeError);
  });

  it('refuses a clock that is not an instant', () => {
    expect(() => summariseModSynergy({ ...pricedInput([[ABC, 1]]), now: 'today' })).toThrow(RangeError);
  });
});

const thinAt = (entry: RareJewelTrackedEntry, priceDivine: number, sampleSize = 1): DatasetEntry =>
  publishedAs(entry, { state: 'priced', observation: { ...observation(priceDivine), sampleSize } });
const soundAt = (entry: RareJewelTrackedEntry, priceDivine: number): DatasetEntry => publishedAs(entry, priced(priceDivine));
const pairOf = (dataset: readonly DatasetEntry[], threshold = 0): RareJewelSynergyAnchor =>
  anchorIn(summariseModSynergy(inputOf([ABC, ABD, ABE], dataset, { threshold })).pairs, pairKey('a', 'b'));

describe('summariseModSynergy: the trust of best and the median', () => {
  it('gives best the trust of its own price, whatever the other prices are', () => {
    expect(pairOf([thinAt(ABC, 9), soundAt(ABD, 5)])).toMatchObject({ maxDivine: 9, maxTrust: { verdict: 'rough', reasons: [{ kind: 'thin', listings: 1 }] } });
    expect(pairOf([soundAt(ABC, 9), thinAt(ABD, 5)])).toMatchObject({ maxDivine: 9, maxTrust: { verdict: 'current' } });
    expect(pairOf([thinAt(ABC, 0)])).toMatchObject({ maxDivine: 0, maxTrust: { verdict: 'rough' }, isMedianRough: true });
  });

  it('calls the median of an odd count rough by the one price in the middle', () => {
    expect(pairOf([soundAt(ABC, 9), thinAt(ABD, 5), soundAt(ABE, 1)]).isMedianRough).toBe(true);
    expect(pairOf([thinAt(ABC, 9), soundAt(ABD, 5), thinAt(ABE, 1)]).isMedianRough).toBe(false);
  });

  it('calls the median of an even count rough by either of its two middle prices', () => {
    expect(pairOf([thinAt(ABC, 9), soundAt(ABD, 5)]).isMedianRough).toBe(true);
    expect(pairOf([soundAt(ABC, 9), thinAt(ABD, 5)]).isMedianRough).toBe(true);
    expect(pairOf([soundAt(ABC, 9), soundAt(ABD, 5)]).isMedianRough).toBe(false);
  });

  it('looks for the middle among the qualifying prices only', () => {
    const dataset = [soundAt(ABC, 9), thinAt(ABD, 5), soundAt(ABE, 1)];
    expect(pairOf(dataset, 6).isMedianRough).toBe(false);
    expect(pairOf(dataset, 2).isMedianRough).toBe(true);
  });

  it('lets a current price speak for a middle price that several triples share, in any order', () => {
    const dataset = [thinAt(ABC, 5), soundAt(ABD, 5), thinAt(ABE, 5)];
    for (const seed of [1, 2, 3]) {
      expect(pairOf(permute(dataset, seed)).isMedianRough).toBe(false);
    }
  });

  it('gives a single modifier the same two figures as a pair', () => {
    const { singles } = summariseModSynergy(inputOf([ABC], [thinAt(ABC, 9)]));
    expect(singles).toHaveLength(3);
    for (const single of singles) {
      expect(single).toMatchObject({ isMedianRough: true, maxTrust: { verdict: 'rough' } });
    }
  });

  it('lets a current price speak for best among equal prices, and else the first entry key', () => {
    for (const dataset of [[thinAt(ABC, 9), soundAt(ABD, 9)], [soundAt(ABC, 9), thinAt(ABD, 9)]]) {
      expect(pairOf(dataset).maxTrust?.verdict).toBe('current');
    }
    const entries = [ABD, ABC];
    const { pairs } = summariseModSynergy(inputOf(entries, [thinAt(ABC, 9, 1), thinAt(ABD, 9, 2)]));
    expect(anchorIn(pairs, pairKey('a', 'b')).maxTrust?.reasons).toEqual([{ kind: 'thin', listings: 1 }]);
  });
});

describe('summariseModSynergy: orders', () => {
  const [ONE, TWO, NONE, EMPTY] = [singleKey('O'), singleKey('T'), singleKey('N'), singleKey('E')];
  const support = pricedInput(
    [...around('E', 1, [1]), ...around('N', 3, []), ...around('O', 1, [90]), ...around('T', 2, [4, 4])],
    { threshold: 2 },
  );

  it('puts an anchor with two qualifying triples before a higher median with one', () => {
    expect(orderOf(summariseModSynergy(support).singles, ONE, TWO, NONE, EMPTY)).toEqual([TWO, ONE, EMPTY, NONE]);
  });

  it('breaks an equal median by the qualifying count, then the anchor key', () => {
    const items = [...around('C', 2, [5, 5]), ...around('A', 2, [5, 5]), ...around('B', 3, [5, 5, 5])];
    expect(orderOf(summariseModSynergy(pricedInput(items, { threshold: 2 })).singles, ...['A', 'B', 'C'].map((letter) => singleKey(letter)))).toEqual(
      ['B', 'A', 'C'].map((letter) => singleKey(letter)),
    );
  });

  it('breaks an equal count by the median, then the anchor key', () => {
    const items = [...around('D', 2, [5, 5]), ...around('A', 2, [5, 5]), ...around('B', 2, [7, 7]), ...around('C', 3, [3, 3, 3])];
    const order = summariseModSynergy(pricedInput(items, { threshold: 2 }), 'count').singles;
    expect(orderOf(order, ...['A', 'B', 'C', 'D'].map((letter) => singleKey(letter)))).toEqual(['C', 'B', 'A', 'D'].map((letter) => singleKey(letter)));
  });

  it('orders the pairs by the chosen order', () => {
    const items: PricedEntry[] = [
      [triple('abc'), 9], [triple('abd'), 9],
      [triple('efg'), 5], [triple('efh'), 5], [triple('efi'), 5],
      [triple('jkl'), 90],
    ];
    const [high, often, once] = [pairKey('a', 'b'), pairKey('e', 'f'), pairKey('j', 'k')];
    const input = pricedInput(items, { threshold: 2 });
    expect(orderOf(summariseModSynergy(input).pairs, high, often, once)).toEqual([high, often, once]);
    expect(orderOf(summariseModSynergy(input, 'count').pairs, high, often, once)).toEqual([often, high, once]);
  });

  it('puts a median of 0 before an absent one, and an anchor without a price by its key', () => {
    const items: PricedEntry[] = [[triple('', { statIds: [stat('A'), stat('B'), stat('C')] })], [triple('', { statIds: [stat('X'), stat('Y'), stat('Z')] }), 0]];
    for (const order of ['median', 'count'] as const) {
      const { singles } = summariseModSynergy(pricedInput(items), order);
      expect(singles.map(({ statIds }) => statIds[0])).toEqual(['X', 'Y', 'Z', 'A', 'B', 'C'].map((letter) => stat(letter)));
    }
  });

  it('gives one result for any order of the entries and the dataset', () => {
    const items: PricedEntry[] = [[ABC, 5], [ABD, 5], [triple('acd'), 5], [triple('bcd'), 1], [triple('abe')], [triple('abc', { jewelType: 'Emerald' }), 5]];
    const { tracked, dataset } = pricedInput(items);
    for (const order of ['median', 'count'] as const) {
      const expected = summariseModSynergy(inputOf(tracked.entries, dataset, { threshold: 2 }), order);
      for (const seed of [1, 2, 3]) {
        const shuffled = inputOf(permute(tracked.entries, seed), permute(dataset, seed + 7), { threshold: 2 });
        expect(summariseModSynergy(shuffled, order)).toEqual(expected);
      }
    }
  });
});

const weighing = (weight: number): WeightsFile =>
  weightsOf({ jewel: { Ruby: pools([tier([line(stat('a'), [1, 2])], { weight })], [tier([line(stat('c'), [1, 2])], { weight })]) } });

describe('the Weights File', () => {
  it('changes no result, whatever its weights and whether it is there (INV-11)', () => {
    const entries: RareJewelTrackedEntry[] = [ABC, ABD];
    const without: RareJewelInput = inputOf(entries, [publishedAs(ABC, priced(3))]);
    for (const weights of [weighing(1), weighing(900)]) {
      expect(rankRareJewels({ ...without, weights })).toEqual(rankRareJewels(without));
      expect(summariseModSynergy({ ...without, weights })).toEqual(summariseModSynergy(without));
    }
  });
});
