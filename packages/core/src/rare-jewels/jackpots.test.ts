import { PUBLISHED_MINIMUM_DIVINE } from '@poe/contracts';
import type { NotYetSyncedReason } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { ATTEMPTED, LEAGUE, observation, OLD_LEAGUE, permute, priced } from '../rank/test-support.ts';
import { EMPTY, jackpotInput, setOf } from './jackpot-test-support.ts';
import type { PublishedTriple, State } from './jackpot-test-support.ts';
// eslint-disable-next-line unicorn/name-replacements -- AD-49 fixes this name.
import { inferFourModJackpots } from './jackpots.ts';
import type { RareJewelJackpot } from './jackpots.ts';
import { keyOf, stat } from './test-support.ts';

const jackpotKey = (letters: string): string =>
  JSON.stringify(['rare-jewel-4mod', 'Ruby', ...letters.split('').map((letter) => stat(letter))]);
const keys = (rows: readonly RareJewelJackpot[]): string[] => rows.map((row) => row.jackpotKey);

const bothWays = (triples: readonly PublishedTriple[]) => [false, true].map((isOn) => inferFourModJackpots(jackpotInput(triples), isOn));

function rowOf(states: readonly State[], shouldIncludeScarce = false): RareJewelJackpot {
  const [row, ...others] = inferFourModJackpots(jackpotInput(setOf('abxy', states)), shouldIncludeScarce);
  if (row === undefined || others.length > 0) {
    throw new Error('expected exactly one row');
  }
  return row;
}

describe('inferFourModJackpots: figures (PRD, 4-Mod Jackpot view)', () => {
  it('values four equal prices at that price, with a ratio and a lift of 1', () => {
    expect(rowOf([4, 4, 4, 4])).toMatchObject({
      jackpotKey: jackpotKey('abxy'),
      jewelType: 'Ruby',
      prefixStatIds: [stat('a'), stat('b')],
      suffixStatIds: [stat('x'), stat('y')],
      inferred: true,
      coverage: 4,
      jackpotScoreDivine: 4,
      coherenceRatio: 1,
      lift: ['a', 'b', 'x', 'y'].map((letter) => ({ statId: stat(letter), lift: 1 })),
    });
  });

  it.each([0, 1, 2, 3])('gives a low lift only to the modifier that the dear triple leaves out (index %i)', (dead) => {
    const row = rowOf([0, 1, 2, 3].map((index) => (index === dead ? 10 : 1)));
    expect(row.jackpotScoreDivine).toBeCloseTo(1.3335, 4);
    expect(row.coherenceRatio).toBeCloseTo(0.1, 12);
    const lifts = row.lift?.map(({ lift }) => Number(lift.toFixed(4)));
    expect(lifts).toEqual([0, 1, 2, 3].map((index) => (index === dead ? 0.1 : 2.1544)));
  });

  it.each([2.95, 3.05, 10 / 3])('gives a lift of exactly 1 and passes a threshold equal to the price %d', (price) => {
    const triples = setOf('abxy', [price, price, price, price]);
    const [row] = inferFourModJackpots(jackpotInput(triples, { filter: { threshold: price } }));
    expect(row?.jackpotScoreDivine).toBeCloseTo(price, 10);
    expect(row?.lift?.map(({ lift }) => lift)).toEqual([1, 1, 1, 1]);
  });

  it('takes the geometric mean of three prices for a scarce row', () => {
    expect(rowOf([4, EMPTY, 4, 4], true)).toMatchObject({ coverage: 3, jackpotScoreDivine: 4, coherenceRatio: 1 });
    const uneven = rowOf([8, 1, 1, EMPTY], true);
    expect(uneven.jackpotScoreDivine).toBeCloseTo(Math.SQRT2, 10);
    expect(uneven.coherenceRatio).toBe(0.125);
    expect(uneven).not.toHaveProperty('lift');
  });
});

describe('inferFourModJackpots: price states', () => {
  it('adds a set with one proven empty search only when scarce rows are on', () => {
    for (const index of [0, 1, 2, 3]) {
      const [off, on] = bothWays(setOf('abxy', [2, 2, 2, 2].with(index, 0).map((price) => (price === 0 ? EMPTY : price))));
      expect(off).toEqual([]);
      expect(on).toHaveLength(1);
      expect(on?.[0]).toMatchObject({ inferred: true, coverage: 3 });
      expect(on?.[0]).not.toHaveProperty('lift');
    }
  });

  it('leaves scarce rows off when the caller does not ask for them', () => {
    expect(inferFourModJackpots(jackpotInput(setOf('abxy', [2, 2, 2, EMPTY])))).toEqual([]);
  });

  const unsynced = (reason: NotYetSyncedReason): State => ({ state: 'not-yet-synced', reason });
  const withoutRow: readonly (readonly [string, readonly State[]])[] = [
    ['no dataset entry', [2, 2, 2, undefined]],
    ['never-synced', [2, 2, 2, unsynced('never-synced')]],
    ['league-mismatch', [2, 2, 2, unsynced('league-mismatch')]],
    ['no-exchange-rate', [2, 2, 2, unsynced('no-exchange-rate')]],
    ['unresolvable', [2, 2, 2, { state: 'unresolvable' }]],
    ['a price of another league', [2, 2, 2, priced(2, OLD_LEAGUE)]],
    ['two empty searches', [2, EMPTY, 2, EMPTY]],
  ];
  it.each(withoutRow)('gives no row, scarce rows on or off: %s', (_name, states) => {
    expect(bothWays(setOf('abxy', states))).toEqual([[], []]);
  });

  it.each([0, 1, 2, 3])('gives no row for a price at the published minimum at index %i, scarce rows on or off (E04-REQ-10)', (index) => {
    const full: readonly State[] = [5, 5, 5, 5].with(index, PUBLISHED_MINIMUM_DIVINE);
    expect(bothWays(setOf('abxy', full))).toEqual([[], []]);
    const others = [0, 1, 2, 3].filter((at) => at !== index);
    for (const empty of others) {
      expect(bothWays(setOf('abxy', full.with(empty, EMPTY)))).toEqual([[], []]);
    }
  });

  it('gives a row for a price just above the published minimum (E04-REQ-10)', () => {
    expect(rowOf([0.0002, 5, 5, 5])).toMatchObject({ coverage: 4, coherenceRatio: 0.00004 });
    expect(rowOf([0.0002, 5, 5, EMPTY], true)).toMatchObject({ coverage: 3 });
  });

  it('gives no row for an empty search of another league, or of no league', () => {
    const [first, second, third, last] = setOf('abxy', [2, 2, 2, EMPTY]);
    const entry = last?.[0];
    if (first === undefined || second === undefined || third === undefined || entry === undefined) {
      throw new Error('expected four triples');
    }
    const oldLeague = { entryKey: keyOf(entry), price: EMPTY, lastSearchLeague: OLD_LEAGUE };
    const noLeague = { entryKey: keyOf(entry), price: EMPTY };
    expect(bothWays([first, second, third, [entry, oldLeague]])).toEqual([[], []]);
    expect(bothWays([first, second, third, [entry, noLeague]])).toEqual([[], []]);
  });

  it('holds the state, the trust and the search fields of each constituent', () => {
    const old = { state: 'priced' as const, observation: { ...observation(2), observedAt: '2026-09-20T12:00:00Z' } };
    const triples = setOf('abxy', [old, 2, 2, EMPTY]).map(([entry, published]): PublishedTriple =>
      published === undefined ? [entry] : [entry, { ...published, lastAttemptedAt: ATTEMPTED, lastSearchId: `id-${keyOf(entry)}` }],
    );
    const [row] = inferFourModJackpots(jackpotInput(triples), true);
    const current = { verdict: 'current', reasons: [] };
    const expected = [
      { leftOut: 'a', price: old, trust: { verdict: 'rough', reasons: [{ kind: 'old', days: 6 }] } },
      { leftOut: 'b', price: priced(2), trust: current },
      { leftOut: 'x', price: priced(2), trust: current },
      { leftOut: 'y', price: EMPTY, trust: { verdict: 'pending', reasons: [{ kind: 'no-listings', minutes: 60 }] } },
    ].map(({ leftOut, price, trust }, index) => {
      const entry = triples[index]?.[0];
      const entryKey = entry && keyOf(entry);
      const search = { lastAttemptedAt: ATTEMPTED, lastSearchId: `id-${String(entryKey)}`, lastSearchLeague: LEAGUE };
      return { leftOutStatId: stat(leftOut), entry, entryKey, price, trust, ...search };
    });
    expect(row?.constituents).toStrictEqual(expected);
  });
});

describe('inferFourModJackpots: order', () => {
  it('puts full rows first, then orders by score, ratio and key', () => {
    const triples = [
      ...setOf('ghwx', [9, 9, 9, EMPTY]),
      ...setOf('ghuv', [9.5, 9.5, 9.5, EMPTY]),
      // Both score 2: sqrt(1 × 256^(1/4)) with a ratio of 1/256, and four prices of 2.
      ...setOf('abst', [1, 1, 1, 256]),
      ...setOf('cdyz', [2, 2, 2, 2]),
      ...setOf('cdst', [2, 2, 2, 2]),
      ...setOf('efst', [3, 3, 3, 3]),
    ];
    const rows = inferFourModJackpots(jackpotInput(permute(triples, 5)), true);
    expect(rows.map((row) => row.jackpotScoreDivine)).toEqual([3, 2, 2, 2, 9.5, 9]);
    expect(keys(rows)).toEqual(['efst', 'cdst', 'cdyz', 'abst', 'ghuv', 'ghwx'].map((letters) => jackpotKey(letters)));
  });

  it('gives one result for any order of the entries and the dataset', () => {
    const triples = [...setOf('abxy', [3.7, 1.3, 2.9, 7.1]), ...setOf('cdxy', [0.1, 0.2, 0.3, 0.7]), ...setOf('efst', [2, 2, 2, EMPTY])];
    const input = jackpotInput(triples);
    const expected = inferFourModJackpots(input, true);
    expect(expected).toHaveLength(3);
    for (const seed of [1, 2, 3, 4]) {
      const tracked = { ...input.tracked, entries: permute(input.tracked.entries, seed) };
      expect(inferFourModJackpots({ ...input, tracked, dataset: permute(input.dataset, seed + 7) }, true)).toStrictEqual(expected);
    }
  });
});
