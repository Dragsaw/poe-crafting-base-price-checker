import { compareByCodeUnit, rareJewelCanonicalKey } from '@poe/contracts';
import type { ModifierWeight, RareJewelTrackedEntry, WeightsClassPools } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { line, pools, tier, weightsOf } from '../cross-file/test-support.ts';
import { rareJewelLegality, rareJewelPairLegality } from './legality.ts';

const P1 = 'explicit.stat_1';
const P2 = 'explicit.stat_2';
const S1 = 'explicit.stat_3';
const S2 = 'explicit.stat_4';

const archetypes = [{ id: 'melee', name: 'Melee', jewelType: 'Ruby' as const, summary: '', prefixStatIds: [P1, P2], suffixStatIds: [S1, S2] }];

const entry = (over: Partial<RareJewelTrackedEntry> = {}): RareJewelTrackedEntry => ({
  kind: 'rare-jewel-3mod',
  jewelType: 'Ruby',
  split: '2P+1S',
  statIds: [P1, P2, S1],
  archetypeTags: ['melee'],
  status: 'active',
  ...over,
});

const KEY = rareJewelCanonicalKey(entry());

type Tags = Parameters<typeof tier>[1];
const rolling = (statId: string, tags: Tags = {}): ModifierWeight => tier([line(statId, [1, 2])], tags);
const notInGame = (statId: string): ModifierWeight => ({ ...rolling(statId, { weight: 0 }), weightSource: 'not-in-game' });

const PARTIAL = { prefix: 'partial', suffix: 'partial' } as const;
const legality = (classPools: WeightsClassPools, entries = [entry()]) => rareJewelLegality({ archetypes, entries }, weightsOf({ jewel: { Ruby: classPools } }));
const checksOf = (...input: Parameters<typeof legality>) => legality(...input).violations.map((violation) => violation.check);

const UNVALIDATED = [{ entryKey: KEY, jewelType: 'Ruby', reason: 'partial-pool' }];

describe('rareJewelLegality', () => {
  it('passes a legal triple', () => {
    expect(legality(pools([rolling(P1), rolling(P2)], [rolling(S1)]))).toEqual({ violations: [], unvalidated: [] });
  });

  it('never reads a weight: a listed tier of weight 0 passes', () => {
    expect(legality(pools([rolling(P1, { weight: 0 }), rolling(P2, { weight: 0 })], [rolling(S1, { weight: 0 })]))).toEqual({ violations: [], unvalidated: [] });
  });

  it('reports two stats of one mod group, in one slot and across slots (GM-15)', () => {
    expect(legality(pools([rolling(P1, { modGroup: 'g' }), rolling(P2, { modGroup: 'g' })], [rolling(S1)]))).toEqual({
      violations: [{ check: 'rare-jewel-mod-group', entryKey: KEY, jewelType: 'Ruby', detail: `${P1} and ${P2} share a mod group` }],
      unvalidated: [],
    });
    expect(checksOf(pools([rolling(P1, { modGroup: 'g' }), rolling(P2)], [rolling(S1, { modGroup: 'g' })]))).toEqual(['rare-jewel-mod-group']);
  });

  it('reports two stats that tags keep apart in both draw orders (GM-16)', () => {
    const left = rolling(P1, { addsTags: ['no_a'], blockedByTags: ['no_b'] });
    const right = rolling(S1, { addsTags: ['no_b'], blockedByTags: ['no_a'] });
    expect(checksOf(pools([left, rolling(P2)], [right]))).toEqual(['rare-jewel-blocked-tag']);
  });

  it('passes a block in one draw order only (AD-17)', () => {
    expect(checksOf(pools([rolling(P1, { addsTags: ['no_a'] }), rolling(P2)], [rolling(S1, { blockedByTags: ['no_a'] })]))).toEqual([]);
  });

  it('reports a stat outside a complete pool, a not-in-game one included', () => {
    expect(legality(pools([rolling(P1), rolling(P2)], [rolling(S2)])).violations).toEqual([
      { check: 'rare-jewel-slot-pool', entryKey: KEY, jewelType: 'Ruby', detail: `${S1} is not in the complete suffix pool` },
    ]);
    expect(checksOf(pools([rolling(P1), rolling(P2)], [notInGame(S1)]))).toEqual(['rare-jewel-slot-pool']);
  });

  it('marks a stat in neither slot of a partial pool', () => {
    expect(legality(pools([rolling(P1), rolling(P2)], [], PARTIAL))).toEqual({ violations: [], unvalidated: UNVALIDATED });
  });

  it('gives the violation only, when the other two stats of that entry break GM-15', () => {
    const result = legality(pools([rolling(P1, { modGroup: 'g' }), rolling(P2, { modGroup: 'g' })], [], PARTIAL));
    expect(result.violations.map((violation) => violation.check)).toEqual(['rare-jewel-mod-group']);
    expect(result.unvalidated).toEqual([]);
  });

  it('reports a stat that a partial pool lists only in the other slot', () => {
    expect(legality(pools([rolling(P1)], [rolling(S1), rolling(P2)], PARTIAL))).toEqual({
      violations: [
        {
          check: 'rare-jewel-slot-pool',
          entryKey: KEY,
          jewelType: 'Ruby',
          detail: `${P2} is tracked as a prefix, and the Weights File lists it only as a suffix`,
        },
      ],
      unvalidated: [],
    });
  });

  it('reads the coverage of the slot of the stat, not of the class', () => {
    expect(checksOf(pools([rolling(P1), rolling(P2)], [], { prefix: 'partial' }))).toEqual(['rare-jewel-slot-pool']);
    expect(legality(pools([rolling(P1), rolling(P2)], [], { suffix: 'partial' })).unvalidated).toEqual(UNVALIDATED);
  });

  it('marks the entry when the Weights File has no pool for the jewel type', () => {
    expect(rareJewelLegality({ archetypes, entries: [entry()] }, weightsOf({}))).toEqual({ violations: [], unvalidated: UNVALIDATED });
  });

  it('reports a stat that the archetype pools give no slot', () => {
    const result = rareJewelLegality({ archetypes: [], entries: [entry()] }, weightsOf({}));
    expect(result.violations.map((violation) => violation.check)).toEqual(['rare-jewel-slot-pool']);
    expect(result.unvalidated).toEqual([]);
  });

  it('skips pruned entries, illegal or unlisted (INV-19)', () => {
    const pruned = { status: 'pruned', prunedReason: 'x' } as const;
    const entries = [entry(pruned), entry({ ...pruned, statIds: [P1, S1, S2], split: '1P+2S' })];
    const classPools = pools([rolling(P1, { modGroup: 'g' }), rolling(P2, { modGroup: 'g' })], [rolling(S1)], PARTIAL);
    expect(legality(classPools, entries)).toEqual({ violations: [], unvalidated: [] });
    expect(rareJewelLegality({ archetypes, entries }, undefined)).toEqual({ violations: [], unvalidated: [] });
  });

  it('marks each active entry weights-absent without a Weights File', () => {
    const other = entry({ statIds: [P1, S1, S2], split: '1P+2S' });
    expect(rareJewelLegality({ archetypes, entries: [other, entry()] }, undefined)).toEqual({
      violations: [],
      unvalidated: [KEY, rareJewelCanonicalKey(other)].map((entryKey) => ({ entryKey, jewelType: 'Ruby', reason: 'weights-absent' })),
    });
  });

  it('merges the details of one check, and sorts by entry key, then check', () => {
    const other = entry({ statIds: [P1, S1, S2], split: '1P+2S' });
    const classPools = pools([rolling(P1, { modGroup: 'g' }), rolling(P2, { modGroup: 'g' })], [rolling(S1, { modGroup: 'g' })]);
    const { violations } = legality(classPools, [other, entry(), entry()]);
    expect(violations.map(({ entryKey, check }) => [entryKey, check])).toEqual([
      [KEY, 'rare-jewel-mod-group'],
      [rareJewelCanonicalKey(other), 'rare-jewel-mod-group'],
      [rareJewelCanonicalKey(other), 'rare-jewel-slot-pool'],
    ]);
    expect(compareByCodeUnit(KEY, rareJewelCanonicalKey(other))).toBe(-1);
    expect(violations[0]?.detail.split('; ')).toHaveLength(3);
  });
});

const pair = (prefix: readonly ModifierWeight[], suffix: readonly ModifierWeight[]) =>
  rareJewelPairLegality(pools(prefix, suffix), { slot: 'prefix', statId: P1 }, { slot: 'suffix', statId: S1 });

describe('rareJewelPairLegality', () => {
  it('is unknown when one stat is not listed in its slot', () => {
    expect(pair([rolling(P1)], [])).toBe('unknown');
    expect(pair([notInGame(P1)], [rolling(S1)])).toBe('unknown');
    expect(pair([rolling(S1)], [rolling(P1)])).toBe('unknown');
  });

  it('is legal when any two tiers can share an item', () => {
    expect(pair([rolling(P1, { modGroup: 'g' }), rolling(P1)], [rolling(S1, { modGroup: 'g' })])).toBe('legal');
  });

  it('names the mod group only when every pair of tiers shares one', () => {
    const blocked = rolling(P1, { addsTags: ['no_a'], blockedByTags: ['no_b'] });
    const suffix = rolling(S1, { modGroup: 'g', addsTags: ['no_b'], blockedByTags: ['no_a'] });
    expect(pair([rolling(P1, { modGroup: 'g' })], [suffix])).toBe('rare-jewel-mod-group');
    expect(pair([rolling(P1, { modGroup: 'g' }), blocked], [suffix])).toBe('rare-jewel-blocked-tag');
  });
});
