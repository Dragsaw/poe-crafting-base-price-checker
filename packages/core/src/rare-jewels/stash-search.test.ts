import { describe, expect, it } from 'vitest';

import { LEAGUE, OLD_LEAGUE, priced } from '../rank/test-support.ts';
import type { JewelPool } from './jewel-pool.ts';
import { jewelText } from './jewel-text.ts';
import { GOOD_SEARCH_SHARE, JACKPOT_LIMIT_DIVINE, stashSearches, stashSearchTriples } from './stash-search.ts';
import { legalKinds } from './stash-search/legal-kinds.ts';
import { readyOf, smallPool, tripleAt } from './stash-search/stash-test-support.ts';
import { groupTests, isMarkedBy } from './stash-search/text-match.ts';
import { inputOf, pricedInput, pruned, publishedAs, triple } from './test-support.ts';

const keysOf = (triples: readonly { readonly entryKey: string }[]): string[] => triples.map(({ entryKey }) => entryKey);

/** 20 prefixes and 20 suffixes, each with one safe piece of 18 letters: the name of the next modifier holds each shorter part. */
function wordyPool(): JewelPool {
  const modifiers = [...'abcdefghijklmnopqrst'].flatMap((first) => ['y', 'z'].map((second) => `${first}${second}`.repeat(9)));
  return {
    jewelType: 'Ruby',
    modifiers: modifiers.map((word, at) => {
      const before = modifiers.at(at - 1) ?? '';
      const slot = at < 20 ? 'prefix' : 'suffix';
      return { slot, statId: `m${String(at)}`, affixName: `${before.slice(1)} / ${before.slice(0, -1)}`, wordings: [`+9% ${word}!`] };
    }),
    excludedPairs: [],
  };
}

/** 13 triples without a common modifier, each one Divine below the last: one group for 12 of them takes 230 characters, and for 13 it takes 249. */
const APART = Array.from({ length: 13 }, (_, at) => {
  const numbers = at < 7 ? [2 * at, 2 * at + 1, 20 + at] : [7 + at, 13 + 2 * at, 14 + 2 * at];
  return tripleAt(numbers.map((number) => `m${String(number)}`).join(' '), JACKPOT_LIMIT_DIVINE + 13 - at);
});

describe('the Jackpot search (E06-REQ-01)', () => {
  it('finds each triple at the limit or above it, and a price of exactly the limit counts', () => {
    const triples = [tripleAt('p0 p1 s0', JACKPOT_LIMIT_DIVINE), tripleAt('p2 p3 s1', JACKPOT_LIMIT_DIVINE + 2), tripleAt('p1 s0 s2', JACKPOT_LIMIT_DIVINE - 0.01), tripleAt('p0 p2 s1')];
    const { jackpot, unpricedCount } = stashSearches(smallPool(5, 5), triples, 1);
    expect(keysOf(readyOf(jackpot).found)).toEqual(['p2 p3 s1', 'p0 p1 s0']);
    expect(readyOf(jackpot).leftOut).toEqual([]);
    expect(unpricedCount).toBe(1);
  });

  it('drops the lowest prices first when no text holds them all, and names them (INV-24)', () => {
    const { jackpot } = stashSearches(wordyPool(), APART, 1);
    const { text, found, leftOut } = readyOf(jackpot);
    expect(text.length).toBeLessThanOrEqual(250);
    expect(keysOf(found)).toEqual(keysOf(APART.slice(0, 12)));
    expect(keysOf(leftOut)).toEqual(keysOf(APART.slice(12)));
  });

  it('marks no other kind when groups can tell them apart', () => {
    const triples = ['p0 p1 s0', 'p0 p1 s1', 'p0 p1 s2', 'p0 s0 s1'].map((stats) => tripleAt(stats, JACKPOT_LIMIT_DIVINE));
    expect(readyOf(stashSearches(smallPool(6, 6), triples, 1).jackpot)).toMatchObject({ found: { length: 4 }, markedKinds: 16, worthKinds: 16 });
  });

  it('has no text when no piece is safe', () => {
    const pool = smallPool(3, 3);
    const mute = { ...pool, modifiers: pool.modifiers.map((modifier) => ({ ...modifier, wordings: ['9% abc'] })) };
    const only = tripleAt('p0 p1 s0', JACKPOT_LIMIT_DIVINE);
    expect(stashSearches(mute, [only], 1).jackpot).toEqual({ state: 'no-text', leftOut: [only] });
  });
});

describe('the Good search (E06-REQ-02)', () => {
  it('keeps the share of worth kinds, and names what it leaves out', () => {
    const triples = ['p0 p1 s0', 'p2 p3 s1', 'p4 p5 s2', 'p0 s4 s5', 'p1 p4 s3', 'p3 s0 s5'].map((stats, index) => tripleAt(stats, 9 - index));
    const good = readyOf(stashSearches(smallPool(6, 6), triples, 1).good);
    expect(good.worthKinds / good.markedKinds).toBeGreaterThanOrEqual(GOOD_SEARCH_SHARE);
    expect(new Set(keysOf([...good.found, ...good.leftOut]))).toEqual(new Set(keysOf(triples)));
  });

  it('spends the characters that are left on fewer wrong marks', () => {
    // The five kinds that hold the triple are the least that a text can mark. The share alone allows 25.
    const { good } = stashSearches(smallPool(6, 6), [tripleAt('p0 p1 s0', 2)], 1);
    expect(readyOf(good)).toMatchObject({ markedKinds: 5, worthKinds: 5 });
  });

  it('has no text when a text exists and none reaches the share', () => {
    const pool = smallPool(6, 6);
    const alike = { ...pool, modifiers: pool.modifiers.map((modifier) => ({ ...modifier, wordings: ['9% increased Yodel'] })) };
    const only = tripleAt('p0 p1 s0', JACKPOT_LIMIT_DIVINE);
    const { jackpot, good } = stashSearches(alike, [only], 1);
    expect(jackpot.state).toBe('ready');
    expect(good).toEqual({ state: 'no-text', leftOut: [only] });
  });
});

/** The triples that the Good search keeps when the one at each index has this price. Never all of them. */
const keptAt = (priceOf: (at: number) => number): string[] => {
  const triples = APART.map(({ entryKey }, at) => tripleAt(entryKey, priceOf(at)));
  const { found, leftOut } = readyOf(stashSearches(wordyPool(), triples, 1).good);
  expect(leftOut.length).toBeGreaterThan(0);
  return keysOf(found);
};

describe('the Good search, when not every triple fits', () => {
  it('keeps the dear triples, whichever they are', () => {
    expect(keptAt((at) => (at < 2 ? 90 : 1)).slice(0, 2)).toEqual(keysOf(APART.slice(0, 2)));
    expect(keptAt((at) => (at > 10 ? 90 : 1)).slice(0, 2)).toEqual(keysOf(APART.slice(11)));
    // Three of the 13 fit: both at 5 Divine, and one at 4.
    expect(new Set(keptAt((at) => 1 + (at % 5)))).toEqual(new Set(keysOf([4, 8, 9].flatMap((at) => APART[at] ?? []))));
  });
});

describe('both searches', () => {
  it('say why they have no text (E06-REQ-04, INV-8)', () => {
    const pool = smallPool(4, 4);
    const none = { state: 'no-price' };
    expect(stashSearches(pool, [], 1)).toEqual({ jackpot: none, good: none, unpricedCount: 0 });
    expect(stashSearches(pool, [tripleAt('p0 p1 s0'), tripleAt('p0 p1 s1')], 0)).toEqual({ jackpot: none, good: none, unpricedCount: 2 });
    const below = { state: 'none-at-limit' };
    expect(stashSearches(pool, [tripleAt('p0 p1 s0', 0.5)], 1)).toEqual({ jackpot: below, good: below, unpricedCount: 0 });
  });

  it('make a text for one priced triple among unpriced ones', () => {
    const { jackpot, good } = stashSearches(smallPool(4, 4), [tripleAt('p0 p1 s0', JACKPOT_LIMIT_DIVINE), tripleAt('p2 p3 s1')], 1);
    for (const search of [jackpot, good]) {
      expect(keysOf(readyOf(search).found)).toEqual(['p0 p1 s0']);
      expect(readyOf(search).text).toMatch(/^ruby "[^"]+"/);
    }
  });

  it('name a triple that no jewel can hold, and count no set with it (GM-15, GM-16)', () => {
    const pool = smallPool(4, 4, { excludedPairs: [['p0', 'p1'], ['p2', 's1']] });
    const { jackpot } = stashSearches(pool, [tripleAt('p0 p1 s0', JACKPOT_LIMIT_DIVINE + 1), tripleAt('p2 p3 s0', JACKPOT_LIMIT_DIVINE)], 1);
    const { text, found, leftOut, markedKinds, worthKinds } = readyOf(jackpot);
    expect([keysOf(found), keysOf(leftOut)]).toEqual([['p2 p3 s0'], ['p0 p1 s0']]);
    // The same counts from whole item texts, one for each kind that can exist.
    const tests = groupTests(text);
    const marked: number[][] = [];
    legalKinds(pool).forEach((...kind) => {
      const held = kind.flatMap((index) => pool.modifiers[index] ?? []);
      const itemText = jewelText('Ruby', held.map(({ slot, affixName, wordings }) => ({ slot, affixName, line: wordings[0] ?? '' })));
      if (isMarkedBy(tests, itemText)) {
        marked.push(kind);
      }
    });
    expect(markedKinds).toBe(marked.length);
    expect(worthKinds).toBe(marked.filter((kind) => [2, 3, 4].every((index) => kind.includes(index))).length);
    expect(stashSearches(pool, [tripleAt('p0 p1 s0', JACKPOT_LIMIT_DIVINE)], 1).jackpot.state).toBe('no-text');
  });

  it('give the same answer for triples of one price in any order', () => {
    const triples = ['p0 p1 s0', 'p2 p3 s1', 'p4 p5 s2', 'p0 s4 s5', 'p1 p4 s3'].map((stats) => tripleAt(stats, JACKPOT_LIMIT_DIVINE));
    expect(stashSearches(smallPool(6, 6), triples.toReversed(), 1)).toEqual(stashSearches(smallPool(6, 6), triples, 1));
  });

  it('name a triple with a modifier that the pool does not hold', () => {
    const gone = tripleAt('p0 p1 zz', JACKPOT_LIMIT_DIVINE + 1);
    const { jackpot } = stashSearches(smallPool(4, 4), [gone, tripleAt('p2 p3 s0', JACKPOT_LIMIT_DIVINE)], 1);
    expect([keysOf(readyOf(jackpot).found), keysOf(readyOf(jackpot).leftOut)]).toEqual([['p2 p3 s0'], ['p0 p1 zz']]);
    expect(stashSearches(smallPool(4, 4), [gone], 1).jackpot).toEqual({ state: 'no-text', leftOut: [gone] });
  });

  it('refuse a threshold that is no number', () => {
    expect(() => stashSearches(smallPool(4, 4), [], NaN)).toThrow(RangeError);
  });
});

describe('stashSearchTriples', () => {
  it('takes the active triples of the type, and no price of another league (INV-12, INV-19)', () => {
    const [here, elsewhere, emerald] = [triple('abc'), triple('abd'), triple('abe', { jewelType: 'Emerald' })];
    const old = priced(9);
    const foreign = old.state === 'priced' ? { ...old, observation: { ...old.observation, league: OLD_LEAGUE } } : old;
    const input = inputOf([here, elsewhere, emerald, pruned('abf')], [publishedAs(here, priced(6)), publishedAs(elsewhere, foreign)]);
    expect(input.activeLeague).toBe(LEAGUE);
    expect(stashSearchTriples(input, 'Ruby').map(({ statIds, priceDivine }) => [statIds.at(-1)?.at(-1), priceDivine])).toEqual([
      ['c', 6],
      ['d', undefined],
    ]);
  });

  it('covers every build, whatever the filters of the page say (OQ-57)', () => {
    const input = pricedInput([[triple('abc'), 1], [triple('acd', { archetypeTags: ['totem'] }), 1]], {
      jewelType: 'Emerald',
      archetypeTags: ['melee'],
      statIds: ['explicit.stat_d'],
      threshold: 2,
    });
    expect(stashSearchTriples(input, 'Ruby')).toHaveLength(2);
  });
});
