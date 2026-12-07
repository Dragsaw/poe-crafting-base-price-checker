import type { ModifierWeight, WeightsLine, WeightsPool } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { JSON_NULL } from '../../shell/test-support/json-null.ts';
import { BODY_ARMOUR, JEWEL, localDataWith } from '../../shell/test-support/verdict-fixtures.ts';
import { type ResolvedModifier, resolveItem } from '../item-resolve.ts';
import { parseItemText } from '../item-text.ts';
import { matchTier } from './matched-tier.ts';

const localData = localDataWith();

function onlyModifier(text: string): ResolvedModifier {
  const parsed = parseItemText(text);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  const { indices } = localData;
  const resolved = resolveItem(parsed.item, { classes: indices.classes, stats: indices.stats, tracked: [] });
  if (!resolved.ok || resolved.item.modifiers.length !== 1) {
    throw new Error('the capture did not resolve to one modifier');
  }
  return resolved.item.modifiers[0] as ResolvedModifier;
}

function suffixPool(categoryId: string, className: string): WeightsPool {
  const pools = localData.set.weights?.bases[categoryId]?.[className];
  if (pools === undefined) {
    throw new Error(`${categoryId}/${className} is not in the extract`);
  }
  return pools.suffix;
}

function tier(tierLabel: string, lines: readonly WeightsLine[], id = tierLabel): ModifierWeight {
  return {
    sourceModifierId: `suffix/${id}`,
    modGroup: id,
    addsTags: [],
    blockedByTags: [],
    itemLevelMin: 1,
    tierLabel,
    weight: 100,
    weightSource: 'published',
    lines: [...lines],
  };
}

const pool = (...entries: ModifierWeight[]): WeightsPool => ({ poolCoverage: 'complete', entries });

/** A one-line suffix T5 at 14.6 in the given range. */
function regen(range: readonly [number, number], line: Partial<ResolvedModifier['lines'][number]> = {}): ResolvedModifier {
  return {
    slot: 'suffix',
    name: 'of Convalescence',
    tier: 5,
    lines: [{ text: '', statId: 'explicit.stat_1', statIds: ['explicit.stat_1'], values: [{ value: 14.6, range }], ...line }],
  };
}

describe("the Matched Tier of the owner's captures (E03-REQ-02, AD-38)", () => {
  it('finds the one LifeRegeneration T5 of the Body_Armours_dex_int suffix pool', () => {
    const match = matchTier(suffixPool('armour.chest', 'Body_Armours_dex_int'), onlyModifier(BODY_ARMOUR));
    expect(match).toMatchObject({ kind: 'matched', tier: { modGroup: 'LifeRegeneration', tierLabel: 'T5' } });
  });

  it('finds the one MaximumLifeOnKillPercent T1 of the Sapphire suffix pool, not the mana tier of the same range', () => {
    const match = matchTier(suffixPool('jewel', 'Sapphire'), onlyModifier(JEWEL));
    expect(match).toMatchObject({ kind: 'matched', tier: { modGroup: 'MaximumLifeOnKillPercent', tierLabel: 'T1' } });
  });

  it('gives the index of the tier in its pool', () => {
    const sapphire = suffixPool('jewel', 'Sapphire');
    const match = matchTier(sapphire, onlyModifier(JEWEL));
    expect(match.kind === 'matched' && sapphire.entries[match.index]).toBe(match.kind === 'matched' && match.tier);
  });
});

describe('a modifier that matches no tier, or several (E03-REQ-03, INV-15)', () => {
  const t5 = tier('T5', [{ statId: 'explicit.stat_1', ranges: [[13.1, 18]] }]);

  it('compares ranges exactly: 13.1-18 is not 13-18', () => {
    expect(matchTier(pool(t5), regen([13.1, 18]))).toMatchObject({ kind: 'matched' });
    expect(matchTier(pool(t5), regen([13, 18]))).toEqual({ kind: 'no-matching-tier' });
  });

  it('needs the tier number: the same lines at T4 do not match', () => {
    expect(matchTier(pool({ ...t5, tierLabel: 'T4' }), regen([13.1, 18]))).toEqual({ kind: 'no-matching-tier' });
  });

  it('needs the stat id', () => {
    expect(matchTier(pool(t5), regen([13.1, 18], { statId: 'explicit.stat_2', statIds: ['explicit.stat_2'] }))).toEqual({ kind: 'no-matching-tier' });
  });

  it('never matches a weights line with no stat id', () => {
    const unresolved = tier('T5', [{ statId: JSON_NULL, ranges: [[13.1, 18]] }]);
    expect(matchTier(pool(unresolved), regen([13.1, 18]))).toEqual({ kind: 'no-matching-tier' });
  });

  it('names two tiers of one label, stat and range in one slot *several tiers*', () => {
    const twin = tier('T5', [{ statId: 'explicit.stat_1', ranges: [[13.1, 18]] }], 'Twin');
    expect(matchTier(pool(t5, twin), regen([13.1, 18]))).toEqual({ kind: 'several-tiers' });
  });

  it('needs the same number of lines', () => {
    const hybrid = tier('T5', [
      { statId: 'explicit.stat_1', ranges: [[13.1, 18]] },
      { statId: 'explicit.stat_2', ranges: [[1, 2]] },
    ]);
    expect(matchTier(pool(hybrid), regen([13.1, 18]))).toEqual({ kind: 'no-matching-tier' });
  });
});

describe('how item lines pair with tier lines', () => {
  it('reads a shared text by any of its catalogue ids', () => {
    const shared = regen([13.1, 18], { statId: undefined, statIds: ['explicit.stat_0', 'explicit.stat_1'] });
    expect(matchTier(pool(tier('T5', [{ statId: 'explicit.stat_1', ranges: [[13.1, 18]] }])), shared)).toMatchObject({ kind: 'matched' });
  });

  it('reads a shared text by its other catalogue id when the tracked entries narrowed it to one', () => {
    const narrowed = regen([13.1, 18], { statId: 'explicit.stat_0', statIds: ['explicit.stat_0', 'explicit.stat_1'] });
    const t5 = tier('T5', [{ statId: 'explicit.stat_1', ranges: [[13.1, 18]] }]);
    const twin = tier('T5', [{ statId: 'explicit.stat_0', ranges: [[13.1, 18]] }], 'Twin');
    expect(matchTier(pool(t5), narrowed)).toMatchObject({ kind: 'matched', tier: t5 });
    expect(matchTier(pool(t5, twin), narrowed)).toEqual({ kind: 'several-tiers' });
  });

  it('matches a negated reduced line to a negative-range tier (GM-53)', () => {
    const reduced = regen([-50, -46], { values: [{ value: -46, range: [-50, -46] }] });
    expect(matchTier(pool(tier('T5', [{ statId: 'explicit.stat_1', ranges: [[-50, -46]] }])), reduced)).toMatchObject({ kind: 'matched' });
    expect(matchTier(pool(tier('T5', [{ statId: 'explicit.stat_1', ranges: [[46, 50]] }])), reduced)).toEqual({ kind: 'no-matching-tier' });
  });

  it('pairs a hybrid modifier line by line in any order, each tier line once', () => {
    const modifier: ResolvedModifier = {
      slot: 'prefix',
      name: "Brute's",
      tier: 4,
      lines: [
        { text: '', statId: 'explicit.stat_a', statIds: ['explicit.stat_a'], values: [{ value: 25, range: [21, 26] }] },
        { text: '', statId: 'explicit.stat_b', statIds: ['explicit.stat_b'], values: [{ value: 22, range: [20, 25] }] },
      ],
    };
    const reversed = tier('T4', [
      { statId: 'explicit.stat_b', ranges: [[20, 25]] },
      { statId: 'explicit.stat_a', ranges: [[21, 26]] },
    ]);
    const doubled = tier('T4', [
      { statId: 'explicit.stat_a', ranges: [[21, 26]] },
      { statId: 'explicit.stat_a', ranges: [[21, 26]] },
    ], 'Doubled');
    expect(matchTier(pool(reversed), modifier)).toMatchObject({ kind: 'matched', tier: reversed });
    expect(matchTier(pool(doubled), modifier)).toEqual({ kind: 'no-matching-tier' });
  });

  it('matches a valueless line to a tier line with no ranges', () => {
    const valueless: ResolvedModifier = { slot: 'suffix', name: 'x', tier: 1, lines: [{ text: '', statId: 'explicit.stat_1', statIds: ['explicit.stat_1'], values: [] }] };
    expect(matchTier(pool(tier('T1', [{ statId: 'explicit.stat_1', ranges: [] }])), valueless)).toMatchObject({ kind: 'matched' });
    expect(matchTier(pool(tier('T1', [{ statId: 'explicit.stat_1', ranges: [[1, 1]] }])), valueless)).toEqual({ kind: 'no-matching-tier' });
  });
});
