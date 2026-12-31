import type { ModifierWeight, RareJewelTrackedEntry, WeightsFile } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { line, pools, tier, weightsOf } from '../cross-file/test-support.ts';
import { permute, priced } from '../rank/test-support.ts';
import { EMPTY, jackpotInput, setOf } from './jackpot-test-support.ts';
import type { PublishedTriple, State } from './jackpot-test-support.ts';
// eslint-disable-next-line unicorn/name-replacements -- AD-49 fixes this name.
import { inferFourModJackpots } from './jackpots.ts';
import type { RareJewelJackpot } from './jackpots.ts';
import type { RareJewelFilter } from './priced-triples.ts';
import { keyOf, publishedAs, stat } from './test-support.ts';

const EVEN = [2, 2, 2, 2];
const FULL = setOf('abxy', EVEN);

/** Such as `abxy`. */
const lettersOf = ({ prefixStatIds, suffixStatIds }: RareJewelJackpot): string => [...prefixStatIds, ...suffixStatIds].map((statId) => statId.at(-1)).join('');

function everyTriple(): PublishedTriple[] {
  const byKey = new Map<string, PublishedTriple>();
  const sets = ['ab', 'ac', 'bc'].flatMap((prefixes) => ['xy', 'xz', 'yz'].map((suffixes) => prefixes + suffixes));
  const items = sets.flatMap((letters) => setOf(letters, EVEN));
  for (const item of items) {
    byKey.set(item[0].statIds.join(' '), item);
  }
  return byKey.values().toArray();
}

describe('inferFourModJackpots: sets', () => {
  it('finds each set once', () => {
    const triples = everyTriple();
    expect(triples).toHaveLength(18);
    const rows = inferFourModJackpots(jackpotInput(triples));
    expect(rows.map((row) => lettersOf(row))).toEqual(['abxy', 'abxz', 'abyz', 'acxy', 'acxz', 'acyz', 'bcxy', 'bcxz', 'bcyz']);
    expect(new Set(rows.map((row) => row.jackpotKey)).size).toBe(9);
  });

  it('gives each row its own four triples when sets share a triple', () => {
    const triples = everyTriple().map(([entry], index): PublishedTriple => [entry, publishedAs(entry, priced(index + 1))]);
    const priceByKey = new Map(triples.map(([entry], index) => [keyOf(entry), index + 1]));
    const rows = inferFourModJackpots(jackpotInput(triples));
    expect(rows).toHaveLength(9);
    for (const { prefixStatIds, suffixStatIds, constituents, coherenceRatio } of rows) {
      const statIds = [...prefixStatIds, ...suffixStatIds];
      const prices = statIds.map((leftOut) => priceByKey.get(keyOf({ jewelType: 'Ruby', statIds: statIds.filter((statId) => statId !== leftOut) })) ?? 0);
      expect(constituents.map(({ leftOutStatId, price }) => [leftOutStatId, price])).toEqual(statIds.map((statId, at) => [statId, priced(prices[at] ?? 0)]));
      expect(constituents.map(({ entry }) => entry.statIds)).toEqual(statIds.map((leftOut) => statIds.filter((statId) => statId !== leftOut)));
      expect(coherenceRatio).toBeCloseTo(Math.min(...prices) / Math.max(...prices), 10);
    }
  });

  it.each([0, 1, 2, 3])('gives no row when the triple at index %i is pruned or not on the list, scarce rows on or off', (index) => {
    const states: readonly State[] = [2, EMPTY];
    for (const state of states) {
      const triples = setOf('abxy', EVEN.map((price, at) => (at === index ? state : price)));
      const prunedOne = triples.map(([entry, published], at): PublishedTriple => [
        at === index ? { ...entry, status: 'pruned', prunedReason: 'no market' } : entry,
        published,
      ]);
      for (const isOn of [false, true]) {
        expect(inferFourModJackpots(jackpotInput(prunedOne), isOn)).toEqual([]);
        expect(inferFourModJackpots(jackpotInput(triples.toSpliced(index, 1)), isOn)).toEqual([]);
      }
    }
  });

  it('takes the slot from the pools, and forms no set with a stat of no single slot', () => {
    const input = jackpotInput(FULL.map(([entry, published]): PublishedTriple => [{ ...entry, split: '2P+1S' }, published]));
    expect(inferFourModJackpots(input)).toHaveLength(1);
    const [archetype] = input.tracked.archetypes;
    const conflicting = archetype === undefined ? [] : [archetype, { ...archetype, suffixStatIds: [stat('a')] }];
    expect(inferFourModJackpots({ ...input, tracked: { ...input.tracked, archetypes: conflicting } })).toEqual([]);
    expect(inferFourModJackpots({ ...input, tracked: { ...input.tracked, archetypes: [] } })).toEqual([]);
  });

  it('does not join the triples of two jewel types', () => {
    const emerald: Partial<RareJewelTrackedEntry> = { jewelType: 'Emerald', archetypeTags: ['bow'] };
    const mixed = [...FULL.slice(0, 2), ...setOf('abxy', EVEN, emerald).slice(2)];
    expect(inferFourModJackpots(jackpotInput(mixed))).toEqual([]);
  });
});

const tagged = (letters: string, tags: readonly string[][]): PublishedTriple[] =>
  setOf(letters, EVEN).map(([entry, published], index): PublishedTriple => [{ ...entry, archetypeTags: tags[index] ?? [] }, published]);

const countAt = (threshold: number, triples: readonly PublishedTriple[], isOn = false): number =>
  inferFourModJackpots(jackpotInput(triples, { filter: { threshold } }), isOn).length;

/** `A` on each triple, and `B` on the one at `index`. */
const oddTagAt = (index: number): string[][] => [['A'], ['A'], ['A'], ['A']].with(index, ['B']);

/** The `archetypeTags` of the rows that show for the chosen archetypes. */
const tagsShown = (triples: readonly PublishedTriple[], ...archetypeTags: string[]): (readonly string[])[] =>
  inferFourModJackpots(jackpotInput(triples, { filter: { archetypeTags } })).map((row) => row.archetypeTags);

describe('inferFourModJackpots: tags and filters', () => {
  it('holds only the archetypes that all four triples carry, sorted by code unit (E04-REQ-11)', () => {
    const common = tagged('abxy', [['melee', 'fire', 'cold'], ['cold', 'melee'], ['cold', 'melee', 'minion'], ['cold', 'melee']]);
    expect(tagsShown(common)).toEqual([['cold', 'melee']]);
    expect(inferFourModJackpots(jackpotInput(common))[0]).not.toHaveProperty('archetypeTagSource');
  });

  it('matches a shared archetype, and not one that only some of the triples carry (E04-REQ-11)', () => {
    const shared = tagged('abxy', [['A', 'B'], ['A', 'B'], ['A', 'C'], ['A']]);
    expect(tagsShown(shared, 'A')).toEqual([['A']]);
    expect([tagsShown(shared, 'B'), tagsShown(shared, 'C')]).toEqual([[], []]);
    const sharesC = tagged('abxy', [['B', 'C'], ['C'], ['C'], ['C']]);
    expect(tagsShown(sharesC, 'B', 'C')).toEqual([['C']]);
  });

  it.each([0, 1, 2, 3])('shows a set that is mixed by the triple at index %i only while no archetype is chosen (E04-REQ-11)', (index) => {
    const mixed = tagged('abxy', oddTagAt(index));
    expect(tagsShown(mixed)).toEqual([[]]);
    expect(inferFourModJackpots(jackpotInput(mixed))[0]).not.toHaveProperty('archetypeTagSource');
    expect([tagsShown(mixed, 'A'), tagsShown(mixed, 'B'), tagsShown(mixed, 'A', 'B')]).toEqual([[], [], []]);
  });

  it.each([0, 1, 2, 3])('reads the tags of the missing triple of a scarce row too, at index %i (E04-REQ-11)', (index) => {
    const tags = oddTagAt(index);
    const states: readonly State[] = EVEN.map((price, at) => (at === index ? EMPTY : price));
    const scarce = setOf('abxy', states).map(([entry, published], at): PublishedTriple => [{ ...entry, archetypeTags: tags[at] ?? [] }, published]);
    const shown = (...archetypeTags: string[]) => inferFourModJackpots(jackpotInput(scarce, { filter: { archetypeTags } }), true);
    expect(shown()).toMatchObject([{ coverage: 3, archetypeTags: [] }]);
    expect([shown('A'), shown('B')]).toEqual([[], []]);
  });

  it('gives equal tags for any order of the entries and the dataset (INV-9)', () => {
    const triples = [...tagged('abxy', [['A', 'B', 'C'], ['A', 'C'], ['A', 'C'], ['A', 'C', 'D']]), ...tagged('cdst', [['A'], ['A'], ['A'], ['B']])];
    const input = jackpotInput(triples);
    const expected = inferFourModJackpots(input);
    expect(expected.map((row) => row.archetypeTags)).toEqual([['A', 'C'], []]);
    for (const seed of [1, 2, 3]) {
      const tracked = { ...input.tracked, entries: permute(input.tracked.entries, seed) };
      expect(inferFourModJackpots({ ...input, tracked, dataset: permute(input.dataset, seed + 7) })).toStrictEqual(expected);
    }
  });

  it('filters the formed sets by type, every modifier and any archetype of the row', () => {
    const triples = [
      ...tagged('abxy', [['fire'], ['fire', 'melee'], ['fire'], ['fire']]),
      ...tagged('acxz', [['cold'], ['melee'], ['cold'], ['cold']]),
      ...setOf('abxy', EVEN, { jewelType: 'Emerald', archetypeTags: ['bow'] }),
    ];
    const found = (filter: Partial<RareJewelFilter>): string[] =>
      inferFourModJackpots(jackpotInput(triples, { filter })).map((row) => `${row.jewelType} ${lettersOf(row)}`);
    expect(found({})).toEqual(['Emerald abxy', 'Ruby abxy', 'Ruby acxz']);
    expect(found({ jewelType: 'Emerald' })).toEqual(['Emerald abxy']);
    expect(found({ statIds: [stat('b')] })).toEqual(['Emerald abxy', 'Ruby abxy']);
    expect(found({ statIds: [stat('a'), stat('z')] })).toEqual(['Ruby acxz']);
    expect(found({ archetypeTags: ['fire'] })).toEqual(['Ruby abxy']);
    expect(found({ archetypeTags: ['fire', 'bow'] })).toEqual(['Emerald abxy', 'Ruby abxy']);
    expect(found({ archetypeTags: ['melee'] })).toEqual([]);
    const [chosen] = inferFourModJackpots(jackpotInput(triples, { filter: { jewelType: 'Ruby', statIds: [stat('b')] } }));
    expect(chosen?.constituents.map(({ entry }) => entry.statIds.map((statId) => statId.at(-1)).join(''))).toEqual(['bxy', 'axy', 'aby', 'abx']);
  });

  it('keeps a score at the threshold and drops one just below it', () => {
    const scarce = setOf('abxy', [2, 2, 2, EMPTY]);
    expect([countAt(2, FULL), countAt(2.0001, FULL)]).toEqual([1, 0]);
    expect([countAt(2, scarce, true), countAt(2.0001, scarce, true)]).toEqual([1, 0]);
  });

  it('compares the threshold with the score, not with the highest or the lowest price', () => {
    const uneven = setOf('abxy', [10, 1, 1, 1]);
    expect([countAt(1.33, uneven), countAt(1.34, uneven)]).toEqual([1, 0]);
    const scarce = setOf('abxy', [8, 1, 1, EMPTY]);
    expect([countAt(1.41, scarce, true), countAt(1.42, scarce, true)]).toEqual([1, 0]);
  });
});

type TagsByLetter = Readonly<Record<string, Parameters<typeof tier>[1]>>;

const tiersOf = (letters: string, tags: TagsByLetter): ModifierWeight[] =>
  letters.split('').map((letter) => tier([line(stat(letter), [1, 2])], tags[letter]));

/** `Ruby` pools of `a`, `b` and the suffixes; they are `partial`, so a stat can be missing. */
const ruby = (tags: TagsByLetter = {}, suffixes = 'xy'): WeightsFile =>
  weightsOf({ jewel: { Ruby: pools(tiersOf('ab', tags), tiersOf(suffixes, tags), { prefix: 'partial', suffix: 'partial' }) } });

/** Every stat with its own weight, a multiple of `step`; a step of 0 gives every stat the weight 0. */
const weighted = (step: number): WeightsFile =>
  ruby(Object.fromEntries(['a', 'b', 'x', 'y'].map((letter, index) => [letter, { weight: step * (index + 1) }])));

const rowsWith = (weights?: WeightsFile) => inferFourModJackpots(jackpotInput(FULL, weights && { weights }));

describe('inferFourModJackpots: Weights File', () => {
  it.each(['ab', 'ax', 'ay', 'bx', 'by', 'xy'])('drops a set whose pair %s breaks GM-15 or GM-16', (pair) => {
    const [left = '', right = ''] = pair;
    expect(rowsWith()).toHaveLength(1);
    expect(rowsWith(ruby({ [left]: { modGroup: 'g' }, [right]: { modGroup: 'g' } }))).toEqual([]);
    const blocked = { [left]: { addsTags: ['no_a'], blockedByTags: ['no_b'] }, [right]: { addsTags: ['no_b'], blockedByTags: ['no_a'] } };
    expect(rowsWith(ruby(blocked))).toEqual([]);
  });

  it('gives equal rows with and without a Weights File that allows the set', () => {
    expect(rowsWith(ruby())).toStrictEqual(rowsWith());
    expect(rowsWith(ruby({ a: { addsTags: ['no_a'] }, x: { blockedByTags: ['no_a'] } }))).toStrictEqual(rowsWith());
  });

  it('keeps a set that the Weights File cannot judge', () => {
    expect(rowsWith(ruby({}, 'x'))).toStrictEqual(rowsWith());
    expect(rowsWith(weightsOf({ jewel: {} }))).toStrictEqual(rowsWith());
  });

  it('judges each jewel type by its own pools', () => {
    const weights = ruby({ a: { modGroup: 'g' }, b: { modGroup: 'g' } });
    const triples = [...FULL, ...setOf('abxy', EVEN, { jewelType: 'Emerald', archetypeTags: ['bow'] })];
    expect(inferFourModJackpots(jackpotInput(triples, { weights })).map((row) => row.jewelType)).toEqual(['Emerald']);
  });

  it('counts a modifier of weight 0 for legality (INV-11)', () => {
    const none = { modGroup: 'g', weight: 0 };
    expect(rowsWith(ruby({ a: none, b: none }))).toEqual([]);
  });

  it('never reads a weight (INV-11)', () => {
    expect(rowsWith(weighted(0))).toHaveLength(1);
    expect(rowsWith(weighted(0))).toStrictEqual(rowsWith(weighted(900)));
  });
});
