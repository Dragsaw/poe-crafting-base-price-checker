import type { TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import {
  AREA_OF_EFFECT,
  CROSSBOW,
  HYBRID,
  hybridEntry,
  JEWEL,
  jewelEntry,
  localDataWith,
  type LocalDataParts,
  PREFIX_JEWEL,
  present,
  priced,
  unpriced,
} from '../shell/test-support/verdict-fixtures.ts';
import { resolveItem } from './item-resolve.ts';
import { parseItemText } from './item-text.ts';
import { sellIndexOf } from './sell-index.ts';
import { decideTap } from './verdict-assembly.ts';

const decide = (text: string, parts: LocalDataParts, settings = present()) => decideTap({ text, localData: localDataWith(parts), settings });

/** One tracked entry and its published state. */
const only = (entry: TrackedEntry, published: LocalDataParts['dataset'] = []): LocalDataParts => ({ tracked: [entry], dataset: published });

describe('the sell rule over the hybrid body armour capture (E02-REQ-18, INV-12)', () => {
  const entry = hybridEntry();

  it('gives sell when the rolls sit in a counting crafted entry of the class', () => {
    expect(decide(HYBRID, only(entry, [priced(entry, 2)]))).toBe('sell');
  });

  it('gives sell at the threshold itself, as `core` reads it', () => {
    expect(decide(HYBRID, only(entry, [priced(entry, 1.5)]))).toBe('sell');
  });

  it('gives vendor when the same entry is priced below the Payout Threshold', () => {
    expect(decide(HYBRID, only(entry, [priced(entry, 1)]))).toBe('vendor');
  });

  it.each([
    ['not-yet-synced with no observation', []],
    ['not-yet-synced as stored', [unpriced(entry, { state: 'not-yet-synced', reason: 'never-synced' })]],
    ['unresolvable', [unpriced(entry, { state: 'unresolvable' })]],
    ['no listings', [unpriced(entry, { state: 'no-listings' })]],
  ] satisfies [string, LocalDataParts['dataset']][])('gives vendor when the only satisfied entry is %s (OQ-33)', (_label, published) => {
    expect(decide(HYBRID, only(entry, published))).toBe('vendor');
  });

  it('gives *other league*, never vendor, when the only satisfied entry is priced in another league (OQ-45)', () => {
    expect(decide(HYBRID, only(entry, [priced(entry, 9, 'Old League')]))).toBe('other-league');
  });

  it("gives sell when the entry's floor is above the Settings Line's item level (OQ-32)", () => {
    const high = hybridEntry({ itemLevelMin: 82 });
    expect(decide(HYBRID, only(high, [priced(high, 2)]), present({ craftingItemLevel: 79 }))).toBe('sell');
  });

  it('gives vendor for a pruned entry', () => {
    const pruned = hybridEntry({ status: 'pruned', prunedReason: 'no buyers' });
    expect(decide(HYBRID, only(pruned, [priced(pruned, 2)]))).toBe('vendor');
  });

  it('gives vendor when a roll sits outside the band', () => {
    const narrow = hybridEntry({ suffix: { kind: 'banded', statId: 'explicit.stat_3301100256', valueMin: -50, valueMax: -48 } });
    expect(decide(HYBRID, only(narrow, [priced(narrow, 2)]))).toBe('vendor');
  });

  it('gives vendor for a satisfied entry of a sibling class (other defence letters)', () => {
    const sibling = hybridEntry({ className: 'Body_Armours_dex_int' });
    expect(decide(HYBRID, only(sibling, [priced(sibling, 2)]))).toBe('vendor');
  });

  it('gives vendor for a class with no crafted tracked entry, without resolving its stats', () => {
    const unknownStat = HYBRID.replace('reduced Poison Duration on you', 'reduced Frobnication');
    expect(decide(unknownStat, {})).toBe('vendor');
    expect(decide(unknownStat, only(entry, [priced(entry, 2)]))).toBe('item-text-not-parsed');
  });

  it('keeps a priced raw entry of the class out of the sell rule', () => {
    const raw: TrackedEntry = {
      kind: 'raw',
      baseTypeId: 'Trailblazer Armour',
      categoryId: 'armour.chest',
      className: 'Body_Armours_str_dex',
      itemLevelMin: 65,
      status: 'active',
    };
    const narrow = hybridEntry({ suffix: { kind: 'banded', statId: 'explicit.stat_3301100256', valueMin: -50, valueMax: -48 } });
    expect(decide(HYBRID, { tracked: [raw], dataset: [priced(raw, 9)] })).toBe('vendor');
    expect(decide(HYBRID, { tracked: [raw, narrow], dataset: [priced(raw, 9), priced(narrow, 9)] })).toBe('vendor');
  });

  it('skips a shared-text line that no tracked entry of the class names, and still decides', () => {
    const spirit = HYBRID.replace('+22(20-25) to maximum Life', '+22(20-25) to Spirit');
    const armourOnly = hybridEntry({ prefix: { kind: 'banded', statId: 'explicit.stat_2451402625', valueMin: 21, valueMax: 26 } });
    expect(decide(spirit, only(armourOnly, [priced(armourOnly, 2)]))).toBe('sell');
  });
});

/** A crossbow entry on the prefix's average and the valueless bolt stat. */
const crossbow = (low: number, high: number): TrackedEntry => ({
  kind: 'crafted',
  categoryId: 'weapon.crossbow',
  className: 'Crossbows',
  itemLevelMin: 65,
  prefix: { kind: 'banded', statId: 'explicit.stat_3336890334', valueMin: low, valueMax: high },
  suffix: { kind: 'valueless', statId: 'explicit.stat_1967051901' },
  status: 'active',
});

describe("the sell rule reads the rolls as the trade site does (GM-31)", () => {
  // The crossbow's suffix line swapped for a line with no number: a valueless stat.
  const valueless = CROSSBOW.replace('Grants 3 Life per Enemy Hit', 'Loads an additional bolt');

  it('compares the average of a two-number line and reads a valueless line as present', () => {
    const entry = crossbow(19, 20);
    expect(decide(valueless, only(entry, [priced(entry, 2)]))).toBe('sell');
  });

  it('gives vendor when the average sits outside the band', () => {
    const entry = crossbow(20, 25);
    expect(decide(valueless, only(entry, [priced(entry, 2)]))).toBe('vendor');
  });

  it('gives vendor when the valueless stat is not on the item; the implicit does not count (GM-50)', () => {
    const entry = crossbow(19, 20);
    expect(decide(CROSSBOW, only(entry, [priced(entry, 2)]))).toBe('vendor');
  });

  it('refuses a line with three values as *Item Text not parsed*', () => {
    const entry = crossbow(19, 20);
    const threeValues = CROSSBOW.replace('Grants 3 Life per Enemy Hit', 'Adds 1(1-2) to 2(2-3) to 3(3-4) Chaos Damage');
    const stats = [{ id: 'explicit.stat_3', text: 'Adds # to # to # Chaos Damage' }];
    const localData = localDataWith({ ...only(entry, [priced(entry, 2)]), stats });
    const parsed = parseItemText(threeValues);
    const { indices } = localData;
    // The line resolves to a stat; only its three values refuse it.
    expect(parsed.ok && resolveItem(parsed.item, { classes: indices.classes, stats: indices.stats, tracked: [entry] })).toMatchObject({ ok: true });
    expect(decideTap({ text: threeValues, localData, settings: present() })).toBe('item-text-not-parsed');
  });

  it('ignores a three-value line whose shared text no tracked entry names, and gives a Verdict', () => {
    const entry = crossbow(19, 20);
    const threeValues = CROSSBOW.replace('Grants 3 Life per Enemy Hit', 'Adds 1(1-2) to 2(2-3) to 3(3-4) Chaos Damage');
    const text = 'Adds # to # to # Chaos Damage';
    const stats = [
      { id: 'explicit.stat_3a', text },
      { id: 'explicit.stat_3b', text },
    ];
    expect(decide(threeValues, { ...only(entry, [priced(entry, 2)]), stats })).toBe('vendor');
  });
});

describe('the augment rule over the jewel capture (E03-REQ-04, INV-11)', () => {
  const entry = jewelEntry();

  it('gives augment when the Matched Tier completes a counting Combination', () => {
    expect(decide(JEWEL, only(entry, [priced(entry, 2)]))).toBe('augment');
  });

  it('gives augment at the threshold itself, and vendor once the threshold is above the price', () => {
    expect(decide(JEWEL, only(entry, [priced(entry, 1.5)]))).toBe('augment');
    expect(decide(JEWEL, only(entry, [priced(entry, 2)]), present({ threshold: 3 }))).toBe('vendor');
  });

  it("applies the Settings Line's Crafting Item Level cap, which the sell rule does not (OQ-31)", () => {
    const high = jewelEntry({ itemLevelMin: 82 });
    expect(decide(JEWEL, only(high, [priced(high, 2)]), present({ craftingItemLevel: 82 }))).toBe('augment');
    expect(decide(JEWEL, only(high, [priced(high, 2)]), present({ craftingItemLevel: 79 }))).toBe('vendor');
  });

  it.each([
    ['pruned', jewelEntry({ status: 'pruned', prunedReason: 'no buyers' })],
    ['for another suffix', jewelEntry({ suffix: { kind: 'banded', statId: 'explicit.stat_1030153674', valueMin: 1, valueMax: 2 } })],
  ])('gives vendor when the only entry is %s', (_label, other) => {
    expect(decide(JEWEL, only(other, [priced(other, 2)]))).toBe('vendor');
  });

  it('gives vendor for one modifier of a class with no crafted tracked entry (INV-15)', () => {
    expect(decide(JEWEL, {})).toBe('vendor');
  });

  it("reads the item's own level: below the prefix tier's level 75 the augment cannot complete the Combination", () => {
    expect(decide(JEWEL.replace('Item Level: 80', 'Item Level: 75'), only(entry, [priced(entry, 2)]))).toBe('augment');
    expect(decide(JEWEL.replace('Item Level: 80', 'Item Level: 74'), only(entry, [priced(entry, 2)]))).toBe('vendor');
  });

  it('decides a prefix Matched Tier the same way, the augment then rolling the suffix', () => {
    const parts = { ...only(entry, [priced(entry, 2)]), stats: [AREA_OF_EFFECT] };
    expect(decide(PREFIX_JEWEL, parts)).toBe('augment');
    expect(decide(PREFIX_JEWEL, parts, present({ threshold: 3 }))).toBe('vendor');
  });
});

describe('the sell index (E02-REQ-18, INV-7)', () => {
  const entry = hybridEntry();

  it('is kept for one Local Data set and threshold, and rebuilt for a new threshold or set', () => {
    const localData = localDataWith(only(entry, [priced(entry, 2)]));
    const first = sellIndexOf(localData, { threshold: 1.5 });
    expect(sellIndexOf(localData, { threshold: 1.5 })).toBe(first);
    expect(sellIndexOf(localData, { threshold: 3 })).not.toBe(first);
    expect(sellIndexOf(localDataWith(only(entry, [priced(entry, 2)])), { threshold: 3 })).not.toBe(first);
  });

  it('gives the next tap the rebuilt index after a threshold change, then after a swap', () => {
    const before = localDataWith(only(entry, [priced(entry, 2)]));
    expect(decideTap({ text: HYBRID, localData: before, settings: present({ threshold: 1.5 }) })).toBe('sell');
    expect(decideTap({ text: HYBRID, localData: before, settings: present({ threshold: 3 }) })).toBe('vendor');
    const swapped = localDataWith({ ...only(entry, [priced(entry, 4)]), version: '2026-12-07T01:00:00.000Z' });
    expect(decideTap({ text: HYBRID, localData: swapped, settings: present({ threshold: 3 }) })).toBe('sell');
  });

  it("keeps each entry's `counts` result, reason included", () => {
    const index = sellIndexOf(localDataWith(only(entry, [priced(entry, 1)])), { threshold: 1.5 });
    expect(index.values().toArray().flat().map((candidate) => candidate.counting)).toMatchObject([{ counts: false, reason: 'under-threshold' }]);
  });
});
