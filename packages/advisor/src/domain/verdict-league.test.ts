import type { DatasetEntry, TrackedEntry } from '@poe/contracts';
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

const decide = (text: string | undefined, parts: LocalDataParts, settings: SettingsLineState = present()) =>
  decideTap({ text, localData: localDataWith(parts), settings });

const hybrid = hybridEntry();
const jewel = jewelEntry();

/** Every observation from the last league, as on a league start before the re-sync (GM-38). */
const lastLeague: LocalDataParts = {
  tracked: [hybrid, jewel],
  dataset: [priced(hybrid, 9, LAST_LEAGUE), priced(jewel, 9, LAST_LEAGUE)],
  referenceLeague: false,
};

const HEADER = "Item Class: Body Armours\nRarity: Magic\nHawker's Jacket\n--------\nEvasion Rating: 237\nEnergy Shield: 73\n--------\nItem Level: 65";

/** The states that are no price for another reason than another league's (OQ-33). */
const notABlock = (entry: TrackedEntry): [string, DatasetEntry[]][] => [
  ['absent from the dataset', []],
  ['stored `not-yet-synced` (`never-synced`)', [unpriced(entry, { state: 'not-yet-synced', reason: 'never-synced' })]],
  ['stored `not-yet-synced` (`league-mismatch`)', [unpriced(entry, { state: 'not-yet-synced', reason: 'league-mismatch' })]],
  ['unresolvable', [unpriced(entry, { state: 'unresolvable' })]],
];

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

  it.each([
    ['no item text', undefined, 'no-item-text'],
    ['a rare item', HYBRID.replace('Rarity: Magic', 'Rarity: Rare'), 'not-magic'],
    ['an unidentified item', `${HEADER}\n--------\nUnidentified`, 'unidentified'],
    ['an unknown class', HYBRID.replace('Item Class: Body Armours', 'Item Class: Gloves'), 'item-text-not-parsed'],
    ['an unknown stat', HYBRID.replace('reduced Poison Duration on you', 'reduced Frobnication'), 'item-text-not-parsed'],
  ] as const)('comes after causes 1 and 2: %s keeps its cause', (_label, text, cause) => {
    expect(decide(text, lastLeague)).toBe(cause);
  });

  it('comes after cause 3: no Local Data keeps *no Local Data*', () => {
    expect(decideTap({ text: HYBRID, localData: undefined, settings: present() })).toBe('no-local-data');
  });
});

describe("the reference league is config.json's league only (AD-40, price checker AD-19)", () => {
  const NEW_LEAGUE = 'Next League';

  it("gives *other league* when every observation is in dataset.json's league but config.json names a new one", () => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset: [priced(hybrid, 9)], configLeague: NEW_LEAGUE, referenceLeague: false })).toBe('other-league');
  });

  it("decides when the observations are in config.json's league though dataset.json names another", () => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset: [priced(hybrid, 9, NEW_LEAGUE)], configLeague: NEW_LEAGUE, referenceLeague: false })).toBe('sell');
  });
});

describe('the sell guard over mixed Local Data (E04-REQ-06, OQ-45)', () => {
  it("gives *other league* when the pair's only satisfied entry is priced in the last league", () => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset: [priced(hybrid, 9, LAST_LEAGUE)] })).toBe('other-league');
  });

  it('gives vendor for an entry under the Payout Threshold in the reference league', () => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset: [priced(hybrid, 0.1)] })).toBe('vendor');
  });

  it('gives *other league* for the same price in the last league: no threshold check on it', () => {
    expect(decide(HYBRID, { tracked: [hybrid], dataset: [priced(hybrid, 0.1, LAST_LEAGUE)] })).toBe('other-league');
  });

  it.each(notABlock(hybrid))('gives vendor when the only satisfied entry is %s (OQ-33)', (_label, dataset) => {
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

  describe('support wins', () => {
    const other = hybridEntry({ itemLevelMin: 70 });

    it('gives *other league* for the last-league entry alone', () => {
      expect(decide(HYBRID, { tracked: [other], dataset: [priced(other, 9, LAST_LEAGUE)] })).toBe('other-league');
    });

    it('gives sell when a counting entry is satisfied beside it', () => {
      expect(decide(HYBRID, { tracked: [hybrid, other], dataset: [priced(hybrid, 2), priced(other, 9, LAST_LEAGUE)] })).toBe('sell');
    });
  });
});

describe('the augment guard over mixed Local Data (E04-REQ-06, OQ-45)', () => {
  it('gives *other league* when the transmute is useful only through a last-league entry', () => {
    expect(decide(JEWEL, { tracked: [jewel], dataset: [priced(jewel, 9, LAST_LEAGUE)] })).toBe('other-league');
  });

  it('gives vendor for an entry under the Payout Threshold in the reference league', () => {
    expect(decide(JEWEL, { tracked: [jewel], dataset: [priced(jewel, 0.1)] })).toBe('vendor');
  });

  it('gives *other league* for the same price in the last league: no threshold check on it', () => {
    expect(decide(JEWEL, { tracked: [jewel], dataset: [priced(jewel, 0.1, LAST_LEAGUE)] })).toBe('other-league');
  });

  it.each(notABlock(jewel))('gives vendor when the only useful entry is %s (OQ-33)', (_label, dataset) => {
    expect(decide(JEWEL, { tracked: [jewel], dataset })).toBe('vendor');
  });

  describe('a last-league entry and the Crafting Item Level cap', () => {
    const high = jewelEntry({ itemLevelMin: 82 });
    const parts: LocalDataParts = { tracked: [high], dataset: [priced(high, 9, LAST_LEAGUE)] };

    it('gives *other league* within the cap', () => {
      expect(decide(JEWEL, parts, present({ craftingItemLevel: 82 }))).toBe('other-league');
    });

    it('gives vendor over the cap', () => {
      expect(decide(JEWEL, parts, present({ craftingItemLevel: 79 }))).toBe('vendor');
    });
  });

  describe('support wins', () => {
    const other = jewelEntry({ prefix: { kind: 'banded', statId: 'explicit.stat_2118708619', valueMin: 10, valueMax: 20 } });

    it('gives *other league* for the last-league entry alone', () => {
      expect(decide(JEWEL, { tracked: [other], dataset: [priced(other, 9, LAST_LEAGUE)] })).toBe('other-league');
    });

    it('gives augment when a counting entry makes it useful beside it', () => {
      const parts: LocalDataParts = { tracked: [jewel, other], dataset: [priced(jewel, 2), priced(other, 9, LAST_LEAGUE)] };
      expect(localDataWith(parts).indices.unrankable.size).toBe(0);
      expect(decide(JEWEL, parts)).toBe('augment');
    });
  });

  it('keeps step 6 first: an Unrankable class over mixed data gives *Unrankable class* (INV-15)', () => {
    const parts: LocalDataParts = { tracked: [jewel], dataset: [priced(jewel, 9, LAST_LEAGUE)], bases: { jewel: { Sapphire: EMPTY_POOLS } } };
    expect(decide(JEWEL, parts)).toBe('unrankable-class');
  });
});
