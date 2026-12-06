import { canonicalKey } from '@poe/contracts';
import type { CraftedTrackedEntry, CraftRecipe, DatasetEntry, ModifierReference, ModifierWeight, WeightsClassPools } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { counts } from '../counts/counts.ts';
import type { CraftingItemLevel } from '../crafting-item-level.ts';
import { combinationSplit, eligible } from '../probability.ts';
import type { CombinationInput, Slot } from '../probability.ts';
import { band, line, OTHER, pools, STAT, tier } from '../probability/test-support.ts';
import { ALL_SPELL_LEVEL, damageStat, levelStat, MANA, wandPools } from '../probability/wand-test-support.ts';
import { isUsefulTransmute } from './useful-transmute.ts';

const LEAGUE = 'Test League';
const THRESHOLD = 1;
const PERFECT = { modifierLevelMin: 70 } as const;
const GREATER = { modifierLevelMin: 44 } as const;
const THIRD = 'explicit.stat_3';

interface Candidate {
  readonly entry: CraftedTrackedEntry;
  readonly published: DatasetEntry;
}

function crafted(
  prefix: ModifierReference,
  suffix: ModifierReference,
  {
    itemLevelMin = 1,
    priceDivine = 5,
    categoryId = 'weapon.wand',
    className = 'Wands',
  }: { readonly itemLevelMin?: number; readonly priceDivine?: number; readonly categoryId?: string; readonly className?: string } = {},
): Candidate {
  const entry: CraftedTrackedEntry = {
    kind: 'crafted',
    categoryId,
    className,
    itemLevelMin,
    prefix,
    suffix,
    status: 'active',
  };
  const observation = {
    league: LEAGUE,
    observedAt: '2026-12-01T10:00:00Z',
    priceDivine,
    sampleSize: 10,
    exchangeObservation: { currencyId: 'exalted', rate: 0.0042, source: 'in-game exchange, by hand', league: LEAGUE, asOf: '2026-12-01T08:00:00Z' },
  };
  return { entry, published: { entryKey: canonicalKey(entry), price: { state: 'priced', observation } } };
}

/** The caller's counting list (INV-13): `counts` under FR-38's cap. */
function countingOf(candidates: readonly Candidate[], craftingItemLevel: CraftingItemLevel = 82): CombinationInput[] {
  return candidates
    .filter(({ entry, published }) => counts(entry, published, { activeLeague: LEAGUE, threshold: THRESHOLD, craftingItemLevel }).counts)
    .map(({ entry }) => entry);
}

interface Case {
  readonly pools: WeightsClassPools;
  readonly matched: ModifierWeight;
  readonly slot?: Slot;
  readonly itemLevel?: number;
  readonly recipe?: Pick<CraftRecipe, 'modifierLevelMin'>;
  readonly counting: readonly CombinationInput[];
}

const isUseful = ({ pools: classPools, matched, slot = 'prefix', itemLevel = 82, recipe = PERFECT, counting }: Case): boolean =>
  isUsefulTransmute({ pools: classPools, matched, slot, itemLevel, recipe, counting });

describe('isUsefulTransmute (E03-REQ-01)', () => {
  it('tells apart two prefix T4 tiers of one tier number by their ranges (GM-42)', () => {
    const SPELL_DAMAGE = 'explicit.stat_spell_damage';
    const wand = wandPools();
    const single = { ...tier([line(SPELL_DAMAGE, [65, 74])], 1000, { itemLevelMin: 60, modGroup: 'SpellDamage' }), tierLabel: 'T4' };
    const hybrid = {
      ...tier([line(SPELL_DAMAGE, [30, 34]), line(MANA, [15, 18])], 1000, { itemLevelMin: 60, modGroup: 'SpellDamageAndMana' }),
      tierLabel: 'T4',
    };
    const classPools = pools([...wand.prefix.entries, single, hybrid], wand.suffix.entries);
    const counting = countingOf([crafted(band(65, 74, SPELL_DAMAGE), band(1, 2, ALL_SPELL_LEVEL))]);

    expect(isUseful({ pools: classPools, matched: single, counting })).toBe(true);
    expect(isUseful({ pools: classPools, matched: hybrid, counting })).toBe(false);

    const hybridReference: ModifierReference = {
      kind: 'hybrid',
      lines: [
        { statId: SPELL_DAMAGE, valueMin: 30, valueMax: 34 },
        { statId: MANA, valueMin: 15, valueMax: 18 },
      ],
    };
    const hybridCounting = countingOf([crafted(hybridReference, band(1, 2, ALL_SPELL_LEVEL))]);
    expect(isUseful({ pools: classPools, matched: hybrid, counting: hybridCounting })).toBe(true);
    expect(isUseful({ pools: classPools, matched: single, counting: hybridCounting })).toBe(false);
  });

  describe('reads own intervals over the unscoped slot pools (AD-11)', () => {
    it('on the Matched Tier slot', () => {
      const low = tier([line(STAT, [5, 12])], 100, { itemLevelMin: 40, modGroup: 'A' });
      const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 75, modGroup: 'A' });
      const other = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 75, modGroup: 'B' });
      const classPools = pools([low, matched], [other]);
      const ownBand = countingOf([crafted(band(13, 20), band(5, 10, OTHER))]);
      const lowBand = countingOf([crafted(band(10, 12), band(5, 10, OTHER))]);
      expect(isUseful({ pools: classPools, matched, counting: ownBand })).toBe(true);
      expect(isUseful({ pools: classPools, matched, counting: lowBand })).toBe(false);
    });

    it("on the augment's slot", () => {
      const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 75, modGroup: 'A' });
      const low = tier([line(OTHER, [5, 12])], 100, { itemLevelMin: 40, modGroup: 'B' });
      const high = tier([line(OTHER, [10, 20])], 100, { itemLevelMin: 75, modGroup: 'B' });
      const classPools = pools([matched], [low, high]);
      const ownBand = countingOf([crafted(band(10, 20), band(13, 20, OTHER))]);
      const lowBand = countingOf([crafted(band(10, 20), band(10, 12, OTHER))]);
      expect(isUseful({ pools: classPools, matched, counting: ownBand })).toBe(true);
      expect(isUseful({ pools: classPools, matched, counting: lowBand })).toBe(false);
    });
  });

  it('does not floor the first modifier: a tier below the floor whose modifier has a higher tier is still useful', () => {
    const low = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 40, modGroup: 'A' });
    const high = tier([line(STAT, [21, 30])], 100, { itemLevelMin: 75, modGroup: 'A' });
    const other = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 72, modGroup: 'B' });
    const classPools = pools([low, high], [other]);
    const combination = crafted(band(10, 20), band(5, 10, OTHER));
    const counting = countingOf([combination]);

    expect(isUseful({ pools: classPools, matched: low, counting })).toBe(true);
    const split = combinationSplit(classPools, combination.entry, { itemLevel: 82, ...PERFECT });
    expect(split).toEqual({ ok: false, reason: { kind: 'empty-contained', slot: 'prefix' } });
  });

  describe('applies GM-8 to the augment slot', () => {
    const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 75, modGroup: 'A' });
    const low = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 40, modGroup: 'B' });
    const counting = countingOf([crafted(band(10, 20), band(5, 10, OTHER))]);

    it('keeps the only tier of its modifier below the floor', () => {
      const classPools = pools([matched], [low]);
      expect(isUseful({ pools: classPools, matched, counting })).toBe(true);
      expect(eligible(classPools.suffix, 82, PERFECT.modifierLevelMin)).toContain(low);
    });

    it('drops it when a higher tier of the same modifier rolls at the item level', () => {
      const high = tier([line(OTHER, [11, 15])], 100, { itemLevelMin: 75, modGroup: 'B' });
      const classPools = pools([matched], [low, high]);
      expect(isUseful({ pools: classPools, matched, counting })).toBe(false);
      expect(eligible(classPools.suffix, 82, PERFECT.modifierLevelMin)).not.toContain(low);
    });

    it('keeps it when the higher tier is above the item level', () => {
      const high = tier([line(OTHER, [11, 15])], 100, { itemLevelMin: 75, modGroup: 'B' });
      const classPools = pools([matched], [low, high]);
      expect(isUseful({ pools: classPools, matched, itemLevel: 74, counting })).toBe(true);
      expect(eligible(classPools.suffix, 74, PERFECT.modifierLevelMin)).toContain(low);
    });
  });

  it("reads the item's own level for the augment, not the Crafting Item Level", () => {
    const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 70, modGroup: 'A' });
    const other = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 80, modGroup: 'B' });
    const classPools = pools([matched], [other]);
    const counting = countingOf([crafted(band(10, 20), band(5, 10, OTHER), { itemLevelMin: 80 })]);

    expect(counting).toHaveLength(1);
    expect(isUseful({ pools: classPools, matched, itemLevel: 79, counting })).toBe(false);
    expect(isUseful({ pools: classPools, matched, itemLevel: 80, counting })).toBe(true);
  });

  describe('applies the exclusions of the Matched Tier (GM-15, GM-16)', () => {
    const counting = countingOf([crafted(band(10, 20), band(5, 10, OTHER))]);

    it('excludes an augment of the same mod group', () => {
      const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 75, modGroup: 'Shared' });
      const other = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 75, modGroup: 'Shared' });
      const filler = tier([line(THIRD, [1, 2])], 100, { itemLevelMin: 75, modGroup: 'C' });
      expect(isUseful({ pools: pools([matched], [other, filler]), matched, counting })).toBe(false);
      const ungrouped = { ...other, modGroup: 'B' };
      expect(isUseful({ pools: pools([matched], [ungrouped, filler]), matched, counting })).toBe(true);
    });

    it('excludes an augment whose blocking tag the Matched Tier adds', () => {
      const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 75, modGroup: 'A', addsTags: ['no_b'] });
      const blocked = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 75, modGroup: 'B', blockedByTags: ['no_b'] });
      const free = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 75, modGroup: 'B' });
      expect(isUseful({ pools: pools([matched], [blocked]), matched, counting })).toBe(false);
      expect(isUseful({ pools: pools([matched], [free]), matched, counting })).toBe(true);
    });

    it('reads the Wands blocking tags', () => {
      const wand = wandPools();
      const fire = wand.prefix.entries.find((entry) => entry.lines[0]?.statId === damageStat('fire'));
      if (fire === undefined) {
        throw new Error('no fire damage tier');
      }
      const toCold = countingOf([crafted(band(10, 20, damageStat('fire')), band(1, 2, levelStat('cold')))]);
      const toFire = countingOf([crafted(band(10, 20, damageStat('fire')), band(1, 2, levelStat('fire')))]);
      expect(isUseful({ pools: wand, matched: fire, counting: toCold })).toBe(false);
      expect(isUseful({ pools: wand, matched: fire, counting: toFire })).toBe(true);
    });
  });

  it('needs the augment to complete the same Combination the Matched Tier is contained in', () => {
    const SECOND_PREFIX = 'explicit.stat_prefix_2';
    const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 70, modGroup: 'A' });
    const otherPrefix = tier([line(SECOND_PREFIX, [1, 5])], 100, { itemLevelMin: 70, modGroup: 'P' });
    const reachable = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 70, modGroup: 'B' });
    const unreachable = tier([line(THIRD, [1, 2])], 100, { itemLevelMin: 80, modGroup: 'C' });
    const classPools = pools([matched, otherPrefix], [reachable, unreachable]);
    const a = crafted(band(10, 20), band(1, 2, THIRD));
    const b = crafted(band(1, 5, SECOND_PREFIX), band(5, 10, OTHER));

    for (const candidates of [[a], [b], [a, b]]) {
      expect(isUseful({ pools: classPools, matched, itemLevel: 75, counting: countingOf(candidates) })).toBe(false);
    }
    expect(isUseful({ pools: classPools, matched, itemLevel: 80, counting: countingOf([a]) })).toBe(true);
  });

  it('counts only through Combinations that `counts` keeps under the cap (INV-13)', () => {
    const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 70, modGroup: 'A' });
    const stats = ['explicit.stat_y1', 'explicit.stat_y2', 'explicit.stat_y3'] as const;
    const suffixes = stats.map((statId, index) => tier([line(statId, [1, 2])], 100, { itemLevelMin: 70, modGroup: `Y${String(index)}` }));
    const classPools = pools([matched], suffixes);
    const counted = crafted(band(10, 20), band(1, 2, stats[0]), { priceDivine: 2 });
    const underThreshold = crafted(band(10, 20), band(1, 2, stats[1]), { priceDivine: 0.5 });
    const overCap = crafted(band(10, 20), band(1, 2, stats[2]), { itemLevelMin: 82, priceDivine: 5 });

    expect(countingOf([counted, underThreshold, overCap], 79)).toEqual([counted.entry]);
    expect(isUseful({ pools: classPools, matched, itemLevel: 79, counting: countingOf([counted, underThreshold, overCap], 79) })).toBe(true);
    expect(isUseful({ pools: classPools, matched, itemLevel: 79, counting: countingOf([underThreshold, overCap], 79) })).toBe(false);
    expect(isUseful({ pools: classPools, matched, itemLevel: 79, counting: [underThreshold.entry, overCap.entry] })).toBe(true);
  });

  describe('a jewel Matched Tier', () => {
    const LIFE_ON_KILL = 'explicit.stat_life_on_kill';
    const MANA_ON_KILL = 'explicit.stat_mana_on_kill';
    const ATTACK_DAMAGE = 'explicit.stat_jewel_attack_damage';
    const lifeOnKill = tier([line(LIFE_ON_KILL, [1, 2])], 500, { itemLevelMin: 75, modGroup: 'MaximumLifeOnKillPercent' });
    const manaOnKill = tier([line(MANA_ON_KILL, [1, 2])], 500, { itemLevelMin: 75, modGroup: 'ManaGainedOnKillPercentage' });
    const attackDamage = tier([line(ATTACK_DAMAGE, [5, 15])], 500, { itemLevelMin: 75, modGroup: 'AttackDamage' });
    const sapphire = pools([attackDamage], [lifeOnKill, manaOnKill]);
    const SAPPHIRE = { categoryId: 'jewel', className: 'Sapphire' } as const;
    const lifeCombination = countingOf([crafted(band(5, 15, ATTACK_DAMAGE), band(1, 2, LIFE_ON_KILL), SAPPHIRE)]);
    const manaCombination = countingOf([crafted(band(5, 15, ATTACK_DAMAGE), band(1, 2, MANA_ON_KILL), SAPPHIRE)]);

    it.each([GREATER, PERFECT])('is useful with a counting suffix-first Combination and a reachable prefix (floor $modifierLevelMin)', (recipe) => {
      expect(isUseful({ pools: sapphire, matched: lifeOnKill, slot: 'suffix', recipe, counting: lifeCombination })).toBe(true);
    });

    it('is not useful at item level 74, where the augment cannot roll', () => {
      expect(isUseful({ pools: sapphire, matched: lifeOnKill, slot: 'suffix', itemLevel: 74, counting: lifeCombination })).toBe(false);
    });

    it('is not useful when the only Combination needs the other suffix', () => {
      expect(isUseful({ pools: sapphire, matched: lifeOnKill, slot: 'suffix', counting: manaCombination })).toBe(false);
    });
  });

  it("agrees with `combinationSplit`'s useful list for tiers at or above the floor at the Crafting Item Level", () => {
    const p1 = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 70, modGroup: 'PA', addsTags: ['no_s'], blockedByTags: ['no_p'] });
    const p2 = tier([line(STAT, [21, 30])], 100, { itemLevelMin: 75, modGroup: 'PA', blockedByTags: ['no_p'] });
    const p3 = tier([line('explicit.stat_p3', [1, 5])], 100, { itemLevelMin: 70, modGroup: 'PB' });
    const s1 = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 72, modGroup: 'SA', blockedByTags: ['no_s'] });
    const s2 = tier([line(OTHER, [11, 20])], 100, { itemLevelMin: 80, modGroup: 'SA', addsTags: ['no_p'], blockedByTags: ['no_s'] });
    const s3 = tier([line(THIRD, [1, 2])], 100, { itemLevelMin: 70, modGroup: 'PA' });
    const s4 = tier([line('explicit.stat_4', [1, 2])], 100, { itemLevelMin: 70, modGroup: 'SC' });
    const classPools = pools([p1, p2, p3], [s1, s2, s3, s4]);
    const combination = crafted(band(10, 30), band(5, 20, OTHER));
    const counting = countingOf([combination]);
    const split = combinationSplit(classPools, combination.entry, { itemLevel: 82, ...PERFECT });
    if (!split.ok) {
      throw new Error(`expected a split, got ${JSON.stringify(split.reason)}`);
    }

    const cases: readonly (readonly [ModifierWeight, Slot, boolean])[] = [
      [p1, 'prefix', false],
      [p2, 'prefix', true],
      [s1, 'suffix', true],
      [s2, 'suffix', false],
    ];
    for (const [matched, slot, expected] of cases) {
      const isMatchedUseful = isUseful({ pools: classPools, matched, slot, counting });
      expect(isMatchedUseful).toBe(expected);
      expect(isMatchedUseful).toBe(split.useful.includes(matched));
    }
  });

  it('is not useful with no counting Combinations', () => {
    const matched = tier([line(STAT, [10, 20])], 100, { itemLevelMin: 70, modGroup: 'A' });
    const other = tier([line(OTHER, [5, 10])], 100, { itemLevelMin: 70, modGroup: 'B' });
    expect(isUseful({ pools: pools([matched], [other]), matched, counting: [] })).toBe(false);
  });
});
