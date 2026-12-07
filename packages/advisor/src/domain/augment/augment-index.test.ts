import { isUsefulTransmute } from '@poe/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AREA_OF_EFFECT, BODY_ARMOUR, JEWEL, jewelEntry, PREFIX_JEWEL, localDataWith, type LocalDataParts, present, priced } from '../../shell/test-support/verdict-fixtures.ts';
import { augmentIndexOf } from './augment-index.ts';
import { decideTap } from '../verdict-assembly.ts';

vi.mock(import('@poe/core'), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, isUsefulTransmute: vi.fn(actual.isUsefulTransmute) };
});

const fills = vi.mocked(isUsefulTransmute);

/** The Settings Line that `present()` holds. */
const LINE = { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 } as const;

const entry = jewelEntry();
const parts: LocalDataParts = {
  tracked: [entry],
  dataset: [priced(entry, 2)],
  recipes: [
    { id: 'greater', currencies: [{ currencyId: 'greater-orb-of-transmutation', quantity: 1 }], modifierLevelMin: 44 },
    { id: 'perfect', currencies: [{ currencyId: 'perfect-orb-of-transmutation', quantity: 1 }], modifierLevelMin: 70 },
  ],
};

beforeEach(() => {
  fills.mockClear();
});

describe('the augment memo (E03-REQ-05, INV-7)', () => {
  it('fills once for 1,000 taps of one class, item level and tier', () => {
    const localData = localDataWith(parts);
    for (let tap = 0; tap < 1000; tap += 1) {
      expect(decideTap({ text: JEWEL, localData, settings: present() })).toBe('augment');
    }
    expect(fills).toHaveBeenCalledTimes(1);
    expect(augmentIndexOf(localData, LINE).useful.size).toBe(1);
  });

  it('fills at most twice for a key the league guard reaches, then answers from the memo (OQ-45)', () => {
    const localData = localDataWith({ ...parts, dataset: [priced(entry, 2, 'Dawn of the Hunt')] });
    for (let tap = 0; tap < 1000; tap += 1) {
      expect(decideTap({ text: JEWEL, localData, settings: present() })).toBe('other-league');
    }
    expect(fills).toHaveBeenCalledTimes(2);
    expect(augmentIndexOf(localData, LINE).useful.size).toBe(1);
  });

  it('fills again for another item level of the same tier', () => {
    const localData = localDataWith(parts);
    decideTap({ text: JEWEL, localData, settings: present() });
    decideTap({ text: JEWEL.replace('Item Level: 80', 'Item Level: 81'), localData, settings: present() });
    expect(fills).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['threshold', { threshold: 1.75 }],
    ['recipe', { recipeId: 'perfect' }],
    ['Crafting Item Level', { craftingItemLevel: 79 }],
  ] as const)('is rebuilt and refilled after a change of %s', (_label, change) => {
    const localData = localDataWith(parts);
    decideTap({ text: JEWEL, localData, settings: present() });
    const before = augmentIndexOf(localData, LINE);
    decideTap({ text: JEWEL, localData, settings: present(change) });
    expect(augmentIndexOf(localData, { ...LINE, ...change })).not.toBe(before);
    expect(fills).toHaveBeenCalledTimes(2);
  });

  it('is rebuilt and refilled after a swap', () => {
    const before = localDataWith(parts);
    decideTap({ text: JEWEL, localData: before, settings: present() });
    const swapped = localDataWith({ ...parts, version: '2026-12-07T01:00:00.000Z' });
    decideTap({ text: JEWEL, localData: swapped, settings: present() });
    expect(augmentIndexOf(swapped, LINE)).not.toBe(augmentIndexOf(before, LINE));
    expect(fills).toHaveBeenCalledTimes(2);
  });

  it('fills once per class: a tap of another class is another key', () => {
    const armour = jewelEntry({
      categoryId: 'armour.chest',
      className: 'Body_Armours_dex_int',
      prefix: {
        kind: 'hybrid',
        lines: [
          { statId: 'explicit.stat_4052037485', valueMin: 43, valueMax: 48 },
          { statId: 'explicit.stat_53045048', valueMin: 142, valueMax: 161 },
        ],
      },
      suffix: { kind: 'banded', statId: 'explicit.stat_3325883026', valueMin: 13.1, valueMax: 18 },
    });
    const localData = localDataWith({ ...parts, tracked: [entry, armour], dataset: [priced(entry, 2), priced(armour, 2)] });
    expect(localData.indices.unrankable.size).toBe(0);
    decideTap({ text: JEWEL, localData, settings: present() });
    decideTap({ text: BODY_ARMOUR, localData, settings: present() });
    expect(fills).toHaveBeenCalledTimes(2);
    expect(augmentIndexOf(localData, LINE).useful.size).toBe(2);
  });

  it('fills once per slot: a prefix tap of the same class and item level is another key', () => {
    const localData = localDataWith({ ...parts, stats: [AREA_OF_EFFECT] });
    expect(decideTap({ text: JEWEL, localData, settings: present() })).toBe('augment');
    expect(decideTap({ text: PREFIX_JEWEL, localData, settings: present() })).toBe('augment');
    expect(fills).toHaveBeenCalledTimes(2);
    expect(fills.mock.calls.map(([input]) => input.slot)).toEqual(['suffix', 'prefix']);
  });

  it("hands the Settings Line's recipe floor to the useful-transmute test", () => {
    const localData = localDataWith(parts);
    decideTap({ text: JEWEL, localData, settings: present() });
    expect(fills.mock.lastCall?.[0].recipe.modifierLevelMin).toBe(44);
    decideTap({ text: JEWEL, localData, settings: present({ recipeId: 'perfect' }) });
    expect(fills.mock.lastCall?.[0].recipe.modifierLevelMin).toBe(70);
  });

  it('keeps the counting Combinations of each class under the cap', () => {
    const high = jewelEntry({ itemLevelMin: 82 });
    const localData = localDataWith({ ...parts, tracked: [high], dataset: [priced(high, 2)] });
    const counting = (craftingItemLevel: 79 | 82) => augmentIndexOf(localData, { ...LINE, craftingItemLevel }).counting.values().toArray().flat();
    expect(counting(82)).toEqual([high]);
    expect(counting(79)).toEqual([]);
  });
});
