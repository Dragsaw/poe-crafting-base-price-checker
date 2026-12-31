import { describe, expect, it } from 'vitest';

import { tripleOf } from './candidates.ts';
import { applyExceptions, decide, exceptionProblems, firstGate, isMeanAtLeast, type Scores } from './decision.ts';
import { readSeed, readSeedArchetypes, SMALL_ARCHETYPE } from './fixture.ts';

const scoresOf = (noClash: number, synergy: number): Scores => ({ no_clash: noClash, single_build_synergy: synergy });

describe('decide', () => {
  const seed = readSeed().map((entry) => ({ ...entry, key: tripleOf(entry.className, entry.statIds).key }));
  const decisions = decide(readSeedArchetypes(), new Map(seed.map(({ key, jevScores }) => [key, jevScores])));

  it('repeats every status and reason of the seed', () => {
    const expected = new Map(seed.map(({ key, status, statusReason }) => [key, { status, reason: statusReason }]));
    expect(expected.size).toBe(3892);
    expect(decisions).toEqual(expected);
    expect(decisions.values().filter(({ reason }) => reason === '4mod_hole_heal').toArray()).toHaveLength(24);
  });

  it('heals the Ruby triple whose partners have a mean of exactly 0.92', () => {
    const { key } = tripleOf('Ruby', ['explicit.stat_1181501418', 'explicit.stat_239367161', 'explicit.stat_4095671657']);
    expect(decisions.get(key)).toEqual({ status: 'active', reason: '4mod_hole_heal' });
  });
});

describe('firstGate', () => {
  it.each([
    [0.69, 0.99, 'pruned', 'mechanic_clash'],
    [0.69, 0.1, 'pruned', 'mechanic_clash'],
    [0.7, 0.99, 'active', 'jev_pass'],
    [0.99, 0.29, 'pruned', 'split_or_weak_synergy'],
    [0.99, 0.3, 'pruned', 'borderline_synergy_below_0_70'],
    [0.99, 0.69, 'pruned', 'borderline_synergy_below_0_70'],
    [0.99, 0.7, 'active', 'jev_pass'],
  ])('decides no_clash %d and single_build_synergy %d as %s, %s', (noClash, synergy, status, reason) => {
    expect(firstGate(scoresOf(noClash, synergy))).toEqual({ status, reason });
  });
});

describe('isMeanAtLeast', () => {
  it('is exact at the bound, where a floating-point mean is not', () => {
    expect(isMeanAtLeast([0.91, 0.86, 0.99], 0.92)).toBe(true);
    expect(isMeanAtLeast([0.92, 0.92, 0.9199999999], 0.92)).toBe(false);
    expect(isMeanAtLeast([1, 1, 0.76], 0.92)).toBe(true);
    expect(isMeanAtLeast([1, 1, 0.759], 0.92)).toBe(false);
  });

  it('reads a score that JavaScript prints with an exponent', () => {
    expect(isMeanAtLeast([1e-7, 1.5e-7], 1.25e-7)).toBe(true);
    expect(isMeanAtLeast([1e-7, 1.4e-7], 1.25e-7)).toBe(false);
    expect(isMeanAtLeast([0, 1], 0.5)).toBe(true);
  });
});

describe('the hole-heal gate', () => {
  const [p1 = '', p2 = ''] = SMALL_ARCHETYPE.prefixStatIds;
  const [s1 = '', s2 = ''] = SMALL_ARCHETYPE.suffixStatIds;
  const keys = ([[p1, p2, s1], [p1, p2, s2], [p1, s1, s2], [p2, s1, s2]] as const).map((stats) => tripleOf('Ruby', stats).key);
  const [hole = '', ...partners] = keys;

  const reasonOf = (own: Scores, others: readonly Scores[]) => {
    const scores = new Map([[hole, own], ...partners.flatMap((key, index) => (others[index] === undefined ? [] : [[key, others[index]] as const]))]);
    return decide([SMALL_ARCHETYPE], scores).get(hole)?.reason;
  };
  const strong = scoresOf(0.9, 0.92);
  const three = [strong, strong, strong];
  const BORDERLINE = 'borderline_synergy_below_0_70';

  it('promotes when every score is exactly at its bound', () => {
    expect(reasonOf(scoresOf(0.9, 0.55), three)).toBe('4mod_hole_heal');
  });

  it.each([
    ['its own no_clash', scoresOf(0.89, 0.55), three],
    ['its own synergy', scoresOf(0.9, 0.54), three],
    ['the no_clash of one partner', scoresOf(0.9, 0.55), [scoresOf(0.89, 0.99), strong, strong]],
    ['the mean synergy of the partners', scoresOf(0.9, 0.55), [scoresOf(0.9, 0.9199999999), strong, strong]],
  ])('keeps the triple pruned when %s is just below the bound', (_name, own, others) => {
    expect(reasonOf(own, others)).toBe(BORDERLINE);
  });

  it('keeps two pruned triples of one set pruned', () => {
    expect(reasonOf(scoresOf(0.99, 0.69), [scoresOf(0.99, 0.69), scoresOf(0.99, 1), scoresOf(0.99, 1)])).toBe(BORDERLINE);
  });

  it('ignores a set with a triple that is no candidate', () => {
    expect(reasonOf(scoresOf(0.99, 0.69), [strong, strong])).toBe(BORDERLINE);
  });

  it('ignores a set that no single archetype holds', () => {
    const split = [
      { ...SMALL_ARCHETYPE, id: 'a', suffixStatIds: [s1] },
      { ...SMALL_ARCHETYPE, id: 'b', suffixStatIds: [s2] },
      { ...SMALL_ARCHETYPE, id: 'c', prefixStatIds: [p1] },
      { ...SMALL_ARCHETYPE, id: 'd', prefixStatIds: [p2] },
    ];
    const scores = new Map(keys.map((key) => [key, scoresOf(0.95, key === hole ? 0.6 : 0.95)]));
    expect(decide(split, scores).get(hole)?.reason).toBe(BORDERLINE);
    expect(decide([SMALL_ARCHETYPE], scores).get(hole)?.reason).toBe('4mod_hole_heal');
  });

  it.each([
    [[0.91, 0.86, 0.99]],
    [[0.99, 0.86, 0.91]],
    [[0.86, 0.99, 0.91]],
  ])('promotes at a mean of exactly 0.92 from %j', (synergies) => {
    expect(reasonOf(scoresOf(0.9, 0.55), synergies.map((synergy) => scoresOf(0.9, synergy)))).toBe('4mod_hole_heal');
  });

  it('heals the only hole of one set and not the holes of a set with two', () => {
    // In the first set only `hole` is pruned. In the set with `s3`, `hole` and `other` are.
    const s3 = 'explicit.stat_3';
    const wide = { ...SMALL_ARCHETYPE, suffixStatIds: [s1, s2, s3] };
    const other = tripleOf('Ruby', [p1, p2, s3]).key;
    const all = [...keys, other, ...([[p1, s1, s3], [p2, s1, s3], [p1, s2, s3], [p2, s2, s3]] as const).map((stats) => tripleOf('Ruby', stats).key)];
    const holes = new Set([hole, other, tripleOf('Ruby', [p1, s2, s3]).key]);
    const scores = new Map(all.map((key) => [key, scoresOf(0.99, holes.has(key) ? 0.69 : 1)]));
    const decisions = decide([wide], scores);
    expect(decisions.get(hole)?.reason).toBe('4mod_hole_heal');
    expect(decisions.get(other)?.reason).toBe(BORDERLINE);
  });
});

describe('exceptions', () => {
  const decisions = new Map([
    ['a', { status: 'active', reason: 'jev_pass' }],
    ['b', { status: 'pruned', reason: 'mechanic_clash' }],
  ] as const);

  it('forces a key to active or to pruned with the reason of the exception', () => {
    const forced = applyExceptions(decisions, { active: ['b'], pruned: [{ key: 'a', prunedReason: 'by hand' }] });
    expect(forced.get('a')).toEqual({ status: 'pruned', reason: 'by hand' });
    expect(forced.get('b')).toEqual({ status: 'active', reason: 'exception' });
  });

  it('names a key in both lists, a repeated key and a key of no candidate', () => {
    const pruned = [{ key: 'a', prunedReason: 'x' }];
    const known = new Set(['a', 'b']);
    expect(exceptionProblems({ active: ['b'], pruned }, known)).toEqual([]);
    expect(exceptionProblems({ active: ['a'], pruned }, known)).toEqual([expect.stringContaining('exception a is named twice')]);
    expect(exceptionProblems({ active: ['b', 'b'], pruned: [] }, known)).toEqual([expect.stringContaining('exception b is named twice')]);
    expect(exceptionProblems({ active: ['c'], pruned: [] }, known)).toEqual(['exception c is not a candidate']);
  });
});
