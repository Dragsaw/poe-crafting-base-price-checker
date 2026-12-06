import type { TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { areStatFiltersSatisfied, type RolledLine, type StatFilter, statFiltersOf } from './stat-filters.ts';

const LIGHTNING = 'explicit.stat_3336890334';
const RARITY = 'explicit.stat_3917489142';
const LIFE = 'explicit.stat_3299347043';

const banded = (id: string, min: number, max: number): StatFilter => ({ id, value: { min, max }, disabled: false });
const one = (statId: string, value: number): RolledLine => ({ statId, values: [value] });

describe('areStatFiltersSatisfied (E02-REQ-15)', () => {
  // `Adds 3(1-3) to 36(31-43) Lightning Damage` (GM-51) averages 19.5 (GM-31).
  it('reads a two-number line at its average', () => {
    const rolled: RolledLine = { statId: LIGHTNING, values: [3, 36] };
    expect(areStatFiltersSatisfied([banded(LIGHTNING, 19.5, 23)], [rolled])).toBe(true);
    expect(areStatFiltersSatisfied([banded(LIGHTNING, 19.5, 23)], [{ statId: LIGHTNING, values: [3, 35] }])).toBe(false);
    expect(areStatFiltersSatisfied([banded(LIGHTNING, 16, 19.5)], [{ statId: LIGHTNING, values: [3, 37] }])).toBe(false);
  });

  it('sums one stat id across modifiers, as the derived summed filter asks (GM-33)', () => {
    const entry: TrackedEntry = {
      kind: 'crafted',
      categoryId: 'accessory.amulet',
      className: 'Amulets',
      itemLevelMin: 75,
      prefix: { kind: 'banded', statId: RARITY, valueMin: 16, valueMax: 19 },
      suffix: { kind: 'banded', statId: RARITY, valueMin: 15, valueMax: 18 },
      status: 'active',
    };
    const filters = statFiltersOf(entry);
    expect(filters).toEqual([banded(RARITY, 31, 37)]);
    expect(areStatFiltersSatisfied(filters, [one(RARITY, 16), one(RARITY, 15)])).toBe(true);
    expect(areStatFiltersSatisfied(filters, [one(RARITY, 16), one(RARITY, 14)])).toBe(false);
    expect(areStatFiltersSatisfied(filters, [one(RARITY, 19), one(RARITY, 19)])).toBe(false);
  });

  it('includes both edges (INV-12)', () => {
    expect(areStatFiltersSatisfied([banded(LIFE, 20, 25)], [one(LIFE, 20)])).toBe(true);
    expect(areStatFiltersSatisfied([banded(LIFE, 20, 25)], [one(LIFE, 25)])).toBe(true);
    expect(areStatFiltersSatisfied([banded(LIFE, 20, 25)], [one(LIFE, 25.1)])).toBe(false);
  });

  it('includes an edge that a decimal float sum lands one ULP past', () => {
    // 1.1 + 2.2 is 3.3000000000000003, and 0.7 + 0.1 is 0.7999999999999999.
    expect(areStatFiltersSatisfied([banded(LIFE, 3, 3.3)], [one(LIFE, 1.1), one(LIFE, 2.2)])).toBe(true);
    expect(areStatFiltersSatisfied([banded(LIFE, 0.8, 1)], [one(LIFE, 0.7), one(LIFE, 0.1)])).toBe(true);
  });

  it('sums the averages of two two-number lines on one stat id', () => {
    const lines: RolledLine[] = [
      { statId: LIGHTNING, values: [1, 3] },
      { statId: LIGHTNING, values: [10, 20] },
    ];
    expect(areStatFiltersSatisfied([banded(LIGHTNING, 17, 17)], lines)).toBe(true);
    expect(areStatFiltersSatisfied([banded(LIGHTNING, 17.5, 20)], lines)).toBe(false);
  });

  it('satisfies an empty filter list with any item, as a raw entry derives it', () => {
    expect(areStatFiltersSatisfied([], [])).toBe(true);
    expect(areStatFiltersSatisfied([], [one(LIFE, 1)])).toBe(true);
  });

  it('asks an unbanded filter only for the stat id', () => {
    const valueless: StatFilter = { id: LIFE, value: {}, disabled: false };
    expect(areStatFiltersSatisfied([valueless], [one(LIFE, 1)])).toBe(true);
    expect(areStatFiltersSatisfied([valueless], [one(RARITY, 1)])).toBe(false);
  });

  it('reads a one-sided edge on the edge it has', () => {
    expect(areStatFiltersSatisfied([{ id: LIFE, value: { min: 10 }, disabled: false }], [one(LIFE, 99)])).toBe(true);
    expect(areStatFiltersSatisfied([{ id: LIFE, value: { max: 0 }, disabled: false }], [one(LIFE, 1)])).toBe(false);
  });

  it('needs every filter of the group', () => {
    const filters = [banded(LIFE, 20, 25), banded(RARITY, 10, 12)];
    expect(areStatFiltersSatisfied(filters, [one(LIFE, 22), one(RARITY, 11)])).toBe(true);
    expect(areStatFiltersSatisfied(filters, [one(LIFE, 22)])).toBe(false);
  });
});

describe('statFiltersOf', () => {
  it('derives no filter for a raw entry', () => {
    expect(
      statFiltersOf({ kind: 'raw', baseTypeId: 'Gold Amulet', categoryId: 'accessory.amulet', className: 'Amulets', itemLevelMin: 82, status: 'active' }),
    ).toEqual([]);
  });
});
