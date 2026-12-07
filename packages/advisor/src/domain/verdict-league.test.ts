import type { DatasetEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import {
  BODY_ARMOUR,
  EMPTY_POOLS,
  HYBRID,
  hybridEntry,
  JEWEL,
  jewelEntry,
  localDataWith,
  type LocalDataParts,
  present,
  priced,
  unpriced,
} from '../shell/test-support/verdict-fixtures.ts';
import type { SettingsLineState } from './settings-line-state.ts';
import { decideTap } from './verdict-assembly.ts';

const LAST_LEAGUE = 'Dawn of the Hunt';

const decide = (text: string, parts: LocalDataParts, settings: SettingsLineState = present()) =>
  decideTap({ text, localData: localDataWith(parts), settings });

const hybrid = hybridEntry();
const jewel = jewelEntry();

/** Every observation from the last league, as on a league start before the re-sync (GM-38). */
const lastLeague: LocalDataParts = {
  tracked: [hybrid, jewel],
  dataset: [priced(hybrid, 9, LAST_LEAGUE), priced(jewel, 9, LAST_LEAGUE)],
  referenceLeague: false,
};

describe('AD-40 step 4: no price in the reference league (E04-REQ-05)', () => {
  it.each([
    ['a hybrid pair', HYBRID],
    ['a jewel transmute', JEWEL],
    ['an item of an untracked class', BODY_ARMOUR],
  ])('gives *other league* for %s when every observation is from the last league', (_label, text) => {
    expect(localDataWith(lastLeague).indices.hasReferenceLeaguePrice).toBe(false);
    expect(decide(text, lastLeague)).toBe('other-league');
  });

  it.each([
    ['no observation at all', []],
    ['only stored `not-yet-synced` states', [unpriced(hybrid, { state: 'not-yet-synced', reason: 'league-mismatch' })]],
  ] satisfies [string, DatasetEntry[]][])('gives *other league* for a dataset with %s', (_label, dataset) => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset, referenceLeague: false })).toBe('other-league');
    expect(decide(BODY_ARMOUR, { tracked: [hybrid], dataset, referenceLeague: false })).toBe('other-league');
  });

  it.each([
    ['absent', { kind: 'absent' }],
    ['unreadable', { kind: 'unreadable' }],
  ] satisfies [string, SettingsLineState][])('comes before step 5: a Settings Line %s still gives *other league*', (_label, settings) => {
    expect(decide(HYBRID, lastLeague, settings)).toBe('other-league');
  });

  it('comes after cause 2: a resolve failure stays *Item Text not parsed*', () => {
    expect(decide(HYBRID.replace('Item Class: Body Armours', 'Item Class: Gloves'), lastLeague)).toBe('item-text-not-parsed');
    expect(decide(HYBRID.replace('reduced Poison Duration on you', 'reduced Frobnication'), lastLeague)).toBe('item-text-not-parsed');
  });
});

describe('the sell guard over mixed Local Data (E04-REQ-06, OQ-45)', () => {
  it("gives *other league* when the pair's only satisfied entry is priced in the last league", () => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset: [priced(hybrid, 9, LAST_LEAGUE)] })).toBe('other-league');
  });

  it.each([
    ['absent from the dataset', []],
    ['stored `not-yet-synced` (`never-synced`)', [unpriced(hybrid, { state: 'not-yet-synced', reason: 'never-synced' })]],
    ['stored `not-yet-synced` (`league-mismatch`)', [unpriced(hybrid, { state: 'not-yet-synced', reason: 'league-mismatch' })]],
    ['unresolvable', [unpriced(hybrid, { state: 'unresolvable' })]],
  ] satisfies [string, DatasetEntry[]][])('gives vendor when the only satisfied entry is %s (OQ-33)', (_label, dataset) => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset })).toBe('vendor');
  });

  it('gives vendor when the last-league entry is pruned', () => {
    const pruned = hybridEntry({ status: 'pruned', prunedReason: 'no buyers' });
    expect(decide(HYBRID, { tracked: [pruned], dataset: [priced(pruned, 9, LAST_LEAGUE)] })).toBe('vendor');
  });

  it("gives vendor when a roll sits outside the last-league entry's band", () => {
    const narrow = hybridEntry({ suffix: { kind: 'banded', statId: 'explicit.stat_3301100256', valueMin: -50, valueMax: -48 } });
    expect(decide(HYBRID, { tracked: [narrow], dataset: [priced(narrow, 9, LAST_LEAGUE)] })).toBe('vendor');
  });

  it('gives sell when one counting entry and one last-league entry are satisfied', () => {
    const other = hybridEntry({ itemLevelMin: 70 });
    expect(decide(HYBRID, { tracked: [other], dataset: [priced(other, 9, LAST_LEAGUE)] })).toBe('other-league');
    expect(decide(HYBRID, { tracked: [hybrid, other], dataset: [priced(hybrid, 2), priced(other, 9, LAST_LEAGUE)] })).toBe('sell');
  });
});

describe('the augment guard over mixed Local Data (E04-REQ-06, OQ-45)', () => {
  it('gives *other league* when the transmute is useful only through a last-league entry', () => {
    expect(decide(JEWEL, { tracked: [jewel], dataset: [priced(jewel, 9, LAST_LEAGUE)] })).toBe('other-league');
  });

  it('gives vendor when the only useful entry is from the last league and over the Crafting Item Level cap', () => {
    const high = jewelEntry({ itemLevelMin: 82 });
    const parts: LocalDataParts = { tracked: [high], dataset: [priced(high, 9, LAST_LEAGUE)] };
    expect(decide(JEWEL, parts, present({ craftingItemLevel: 82 }))).toBe('other-league');
    expect(decide(JEWEL, parts, present({ craftingItemLevel: 79 }))).toBe('vendor');
  });

  it('gives augment when one counting entry and one last-league entry make it useful', () => {
    const other = jewelEntry({ prefix: { kind: 'banded', statId: 'explicit.stat_2118708619', valueMin: 10, valueMax: 20 } });
    const parts: LocalDataParts = { tracked: [jewel, other], dataset: [priced(jewel, 2), priced(other, 9, LAST_LEAGUE)] };
    expect(localDataWith(parts).indices.unrankable.size).toBe(0);
    expect(decide(JEWEL, { tracked: [other], dataset: [priced(other, 9, LAST_LEAGUE)] })).toBe('other-league');
    expect(decide(JEWEL, parts)).toBe('augment');
  });

  it('keeps step 6 first: an Unrankable class over mixed data gives *Unrankable class* (INV-15)', () => {
    const parts: LocalDataParts = { tracked: [jewel], dataset: [priced(jewel, 9, LAST_LEAGUE)], bases: { jewel: { Sapphire: EMPTY_POOLS } } };
    expect(decide(JEWEL, parts)).toBe('unrankable-class');
  });
});
