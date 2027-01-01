import { PUBLISHED_MINIMUM_DIVINE } from '@poe/contracts';
import type { DatasetEntry, PriceState } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { line, pools, tier, weightsOf } from '../cross-file/test-support.ts';
import { LEAGUE, NOW, observation, OLD_LEAGUE, permute, priced } from '../rank/test-support.ts';
import { rankRareJewels } from './leaderboard.ts';
import type { RareJewelFilter } from './priced-triples.ts';
import { inputOf, keyOf, pricedInput, pruned, publishedAs, stat, triple } from './test-support.ts';

const ABC = triple('abc');
const ABD = triple('abd');
const ACD = triple('acd');
const BCD = triple('bcd');

const sampled = (priceDivine: number, sampleSize: number): PriceState => ({
  state: 'priced',
  observation: { ...observation(priceDivine), sampleSize },
});

const keys = (items: readonly { readonly entryKey: string }[]): string[] => items.map(({ entryKey }) => entryKey);

/** Published out of order, one for each price state, and `UNSEEN` that the dataset does not hold. */
const PRICED = triple('abe');
const EMPTY = triple('abf');
const LOST = triple('abg');
const UNRATED = triple('abh');
const UNSEEN = triple('abi');
const EACH_STATE = [UNSEEN, UNRATED, LOST, EMPTY, PRICED];
const EACH_STATE_DATASET: readonly DatasetEntry[] = [
  publishedAs(PRICED, priced(3)),
  publishedAs(EMPTY, { state: 'no-listings' }),
  publishedAs(LOST, { state: 'unresolvable' }),
  publishedAs(UNRATED, { state: 'not-yet-synced', reason: 'no-exchange-rate' }),
];

describe('rankRareJewels: rows', () => {
  it('orders by price, then the larger sample, then the entry key (AD-49)', () => {
    const dataset = [
      publishedAs(ABC, sampled(5, 4)),
      publishedAs(ABD, sampled(5, 9)),
      publishedAs(ACD, sampled(5, 4)),
      publishedAs(BCD, sampled(7, 1)),
    ];
    expect(keys(rankRareJewels(inputOf([ACD, ABC, ABD, BCD], dataset)).rows)).toEqual([BCD, ABD, ABC, ACD].map((entry) => keyOf(entry)));
  });

  it('gives one result for any order of the entries and the dataset', () => {
    const entries = [...EACH_STATE, ABC, ABD, ACD, BCD, triple('xyz')];
    const dataset = [...EACH_STATE_DATASET, ...[ABC, ABD, ACD, BCD].map((entry) => publishedAs(entry, priced(3)))];
    const expected = rankRareJewels(inputOf(entries, dataset));
    for (const seed of [1, 2, 3]) {
      expect(rankRareJewels(inputOf(permute(entries, seed), permute(dataset, seed + 7)))).toEqual(expected);
    }
  });

  it('matches any chosen archetype, every chosen modifier and the one jewel type', () => {
    const both = triple('abc', { archetypeTags: ['fire', 'melee'] });
    const second = triple('abd', { archetypeTags: ['cold'] });
    const otherTag = triple('abe', { archetypeTags: ['minion'] });
    const oneModifier = triple('acd', { archetypeTags: ['fire'] });
    const otherType = triple('abc', { jewelType: 'Emerald', archetypeTags: ['fire'] });
    const items = [both, second, otherTag, oneModifier, otherType].map((entry) => [entry, 1] as const);
    const rowsOf = (filter: Partial<RareJewelFilter>): Set<string> => new Set(keys(rankRareJewels(pricedInput(items, filter)).rows));
    const setOf = (...entries: readonly (typeof both)[]): Set<string> => new Set(entries.map((entry) => keyOf(entry)));

    expect(rowsOf({ jewelType: 'Ruby', archetypeTags: ['fire', 'cold'], statIds: [stat('a'), stat('b')] })).toEqual(setOf(both, second));
    expect(rowsOf({ archetypeTags: ['fire', 'cold'] })).toEqual(setOf(both, second, oneModifier, otherType));
    expect(rowsOf({ statIds: [stat('a'), stat('b')] })).toEqual(setOf(both, second, otherTag, otherType));
    expect(rowsOf({ jewelType: 'Emerald' })).toEqual(setOf(otherType));
    expect(rowsOf({}).size).toBe(5);
  });

  it('keeps a price at the threshold, and counts 0 Divine as a price', () => {
    const items = [[ABC, 0], [ABD, 0.25]] as const;
    expect(keys(rankRareJewels(pricedInput(items)).rows)).toEqual([keyOf(ABD), keyOf(ABC)]);
    const above = rankRareJewels(pricedInput(items, { threshold: 0.25 }));
    expect(keys(above.rows)).toEqual([keyOf(ABD)]);
    expect(above.counts.priced).toBe(2);
  });

  it('counts a price at the published minimum as priced (E04-REQ-10)', () => {
    const { rows, counts } = rankRareJewels(pricedInput([[ABC, PUBLISHED_MINIMUM_DIVINE], [ABD, 5]]));
    expect(keys(rows)).toEqual([keyOf(ABD), keyOf(ABC)]);
    expect(counts.priced).toBe(2);
  });

  it('carries the observation and the search fields that the dataset holds, and no absent one', () => {
    const fields = { lastAttemptedAt: '2026-09-26T11:00:00Z', lastSearchId: 'q1', lastSearchLeague: LEAGUE };
    const { rows, noListings } = rankRareJewels(
      inputOf([ABC, ABD, ACD], [
        publishedAs(ABC, priced(2), fields),
        publishedAs(ABD, { state: 'no-listings' }, fields),
        { entryKey: keyOf(ACD), price: priced(1) },
      ]),
    );
    const trust = { verdict: 'current', reasons: [] };
    expect(rows).toStrictEqual([
      { entry: ABC, entryKey: keyOf(ABC), trust, ...fields, observation: observation(2) },
      { entry: ACD, entryKey: keyOf(ACD), trust, observation: observation(1) },
    ]);
    expect(noListings).toStrictEqual([
      { entry: ABD, entryKey: keyOf(ABD), trust: { verdict: 'pending', reasons: [{ kind: 'no-listings', minutes: 60 }] }, ...fields },
    ]);
  });

  it('states an old price and a small sample as reasons (INV-18)', () => {
    const old: PriceState = { state: 'priced', observation: { ...observation(9), observedAt: '2026-09-22T12:00:00Z' } };
    const { rows } = rankRareJewels(inputOf([ABC, ABD], [publishedAs(ABC, old), publishedAs(ABD, sampled(4, 2))]));
    expect(rows.map(({ trust }) => trust)).toEqual([
      { verdict: 'rough', reasons: [{ kind: 'old', days: 4 }] },
      { verdict: 'rough', reasons: [{ kind: 'thin', listings: 2 }] },
    ]);
  });

  it.each([NaN, Infinity, -1])('refuses the threshold %d', (threshold) => {
    expect(() => rankRareJewels(pricedInput([[ABC, 1]], { threshold }))).toThrow(RangeError);
  });

  it('refuses a clock that is not an instant', () => {
    expect(() => rankRareJewels({ ...pricedInput([[ABC, 1]]), now: 'today' })).toThrow(RangeError);
  });
});

describe('rankRareJewels: triples without a price', () => {
  it('puts each price state in its group, with no price field (INV-8)', () => {
    const result = rankRareJewels(inputOf(EACH_STATE, EACH_STATE_DATASET));
    expect(keys(result.rows)).toEqual([keyOf(PRICED)]);
    expect(keys(result.noListings)).toEqual([keyOf(EMPTY)]);
    expect(keys(result.unresolvable)).toEqual([keyOf(LOST)]);
    expect(result.notYetSynced.map(({ entryKey, reason }) => [entryKey, reason])).toEqual([
      [keyOf(UNRATED), 'no-exchange-rate'],
      [keyOf(UNSEEN), 'never-synced'],
    ]);
    for (const unpriced of [...result.noListings, ...result.unresolvable, ...result.notYetSynced]) {
      expect(unpriced).not.toHaveProperty('observation');
      expect(unpriced).not.toHaveProperty('priceDivine');
    }
    expect(result.counts).toEqual({ active: 5, priced: 1, notYetSearched: 1 });
  });

  it('orders each group by the entry key', () => {
    const empty = [BCD, ABC, ACD, ABD].map((entry) => publishedAs(entry, { state: 'no-listings' }));
    const sorted = [ABC, ABD, ACD, BCD].map((entry) => keyOf(entry));
    expect(keys(rankRareJewels(inputOf([BCD, ABC, ACD, ABD], empty)).noListings)).toEqual(sorted);
    expect(keys(rankRareJewels(inputOf([BCD, ABC, ACD, ABD], [])).notYetSynced)).toEqual(sorted);
  });

  it('reads a price of another league as league-mismatch (INV-12)', () => {
    const { rows, notYetSynced, counts } = rankRareJewels(inputOf([ABC], [publishedAs(ABC, priced(50, OLD_LEAGUE))]));
    expect(rows).toEqual([]);
    expect(notYetSynced).toMatchObject([{ reason: 'league-mismatch', trust: { verdict: 'pending', reasons: [{ kind: 'league-mismatch' }] } }]);
    expect(counts).toEqual({ active: 1, priced: 0, notYetSearched: 0 });
  });

  it('counts a triple without a price as not yet searched only until a search in the active league is answered', () => {
    const unread: PriceState = { state: 'not-yet-synced', reason: 'never-synced' };
    const dataset = [
      publishedAs(ABC, unread),
      publishedAs(ABD, unread, { lastSearchLeague: OLD_LEAGUE }),
      { entryKey: keyOf(ACD), price: unread },
      publishedAs(BCD, priced(50, OLD_LEAGUE), { lastSearchLeague: OLD_LEAGUE }),
    ];
    const { notYetSynced, counts } = rankRareJewels(inputOf([ABC, ABD, ACD, BCD], dataset));
    expect(notYetSynced).toHaveLength(4);
    expect(counts).toEqual({ active: 4, priced: 0, notYetSearched: 3 });
  });

  it('reads an empty search of another league, or of no known league, as league-mismatch in group and trust', () => {
    const old = publishedAs(ABC, { state: 'no-listings' }, { lastSearchLeague: OLD_LEAGUE });
    const unknown: DatasetEntry = { entryKey: keyOf(ABD), price: { state: 'no-listings' } };
    const { noListings, notYetSynced, counts } = rankRareJewels(inputOf([ABC, ABD], [old, unknown]));
    expect(noListings).toEqual([]);
    expect(notYetSynced.map(({ reason, trust }) => [reason, trust])).toEqual(
      [ABC, ABD].map(() => ['league-mismatch', { verdict: 'pending', reasons: [{ kind: 'league-mismatch' }] }]),
    );
    expect(notYetSynced[0]?.lastSearchLeague).toBe(OLD_LEAGUE);
    expect(counts.notYetSearched).toBe(2);
  });

  it('counts no unresolvable, empty or priced triple as not yet searched', () => {
    const { counts } = rankRareJewels(inputOf([PRICED, EMPTY, LOST], EACH_STATE_DATASET));
    expect(counts).toEqual({ active: 3, priced: 1, notYetSearched: 0 });
  });

  it('counts no unresolvable triple without a search in the active league as not yet searched', () => {
    const lost: DatasetEntry = { entryKey: keyOf(LOST), price: { state: 'unresolvable' } };
    expect(rankRareJewels(inputOf([LOST], [lost])).counts.notYetSearched).toBe(0);
  });

  it('filters the groups but not the counts', () => {
    const dataset = [publishedAs(ABC, { state: 'no-listings' }), publishedAs(ACD, { state: 'no-listings' }), publishedAs(BCD, priced(4))];
    const result = rankRareJewels(inputOf([ABC, ABD, ACD, BCD], dataset, { statIds: [stat('a'), stat('b'), stat('c')] }));
    expect(result.rows).toEqual([]);
    expect(keys(result.noListings)).toEqual([keyOf(ABC)]);
    expect(result.notYetSynced).toEqual([]);
    expect(result.counts).toEqual({ active: 4, priced: 1, notYetSearched: 1 });
  });

  it('applies the jewel type and the archetype filter to the groups, not to the counts', () => {
    const fire = triple('abd', { archetypeTags: ['fire'] });
    const emerald = triple('abc', { jewelType: 'Emerald' });
    const entries = [ABC, fire, emerald];
    const dataset = entries.map((entry) => publishedAs(entry, { state: 'no-listings' }));
    const ruby = rankRareJewels(inputOf(entries, dataset, { jewelType: 'Ruby' }));
    const burning = rankRareJewels(inputOf(entries, dataset, { archetypeTags: ['fire'] }));
    expect(keys(ruby.noListings)).toEqual([keyOf(ABC), keyOf(fire)]);
    expect(keys(burning.noListings)).toEqual([keyOf(fire)]);
    expect([ruby.counts.active, burning.counts.active]).toEqual([3, 3]);
  });

  it('does not apply the threshold to the groups', () => {
    const { rows, ...low } = rankRareJewels(inputOf(EACH_STATE, EACH_STATE_DATASET));
    const { rows: highRows, ...high } = rankRareJewels(inputOf(EACH_STATE, EACH_STATE_DATASET, { threshold: 1000 }));
    expect([rows.length, highRows.length]).toEqual([1, 0]);
    expect(high).toEqual(low);
  });

  it('leaves a pruned triple out of rows, groups and counts (INV-19)', () => {
    const entries = [pruned('abc'), pruned('abd')];
    expect(rankRareJewels(inputOf(entries, [publishedAs(ABC, priced(99))]))).toEqual({
      rows: [],
      noListings: [],
      notYetSynced: [],
      unresolvable: [],
      counts: { active: 0, priced: 0, notYetSearched: 0 },
    });
  });

  it('reads ages against the clock of the input only', () => {
    const input = inputOf([EMPTY], [publishedAs(EMPTY, { state: 'no-listings' }, { lastAttemptedAt: NOW })]);
    expect(rankRareJewels(input).noListings[0]?.trust.reasons).toEqual([{ kind: 'no-listings', minutes: 0 }]);
  });
});

it('gives the same result whatever the Weights File says (INV-11)', () => {
  const without = inputOf([triple('abc'), triple('abd')], [publishedAs(triple('abc'), priced(3))]);
  for (const weight of [1, 900]) {
    const weights = weightsOf({ jewel: { Ruby: pools([tier([line(stat('a'), [1, 2])], { weight })], [tier([line(stat('c'), [1, 2])], { weight })]) } });
    expect(rankRareJewels({ ...without, weights })).toEqual(rankRareJewels(without));
  }
});
