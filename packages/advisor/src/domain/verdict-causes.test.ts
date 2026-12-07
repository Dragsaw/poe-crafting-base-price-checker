import { describe, expect, it } from 'vitest';

import {
  BODY_ARMOUR,
  EMPTY_POOLS,
  HYBRID,
  hybridEntry,
  JEWEL,
  localDataWith,
  type LocalDataParts,
  present,
  priced,
} from '../shell/test-support/verdict-fixtures.ts';
import { resolveItem } from './item-resolve.ts';
import { parseItemText } from './item-text.ts';
import type { SettingsLineState } from './settings-line-state.ts';
import { decideTap } from './verdict-assembly.ts';

const ABSENT: SettingsLineState = { kind: 'absent' };
const UNREADABLE: SettingsLineState = { kind: 'unreadable' };

const HEADER = "Item Class: Body Armours\nRarity: Magic\nHawker's Jacket\n--------\nEvasion Rating: 237\nEnergy Shield: 73\n--------\nItem Level: 65";
const GLOVES = HYBRID.replace('Item Class: Body Armours', 'Item Class: Gloves');

describe("AD-40's cause 1 and cause 2 (E02-REQ-19)", () => {
  const localData = localDataWith();

  it('names *no item text* when the clipboard never changed', () => {
    expect(decideTap({ text: undefined, localData: undefined, settings: ABSENT })).toBe('no-item-text');
  });

  it.each([
    ['a text that does not parse', 'what the player copied before', 'malformed-header', 'item-text-not-parsed'],
    ['a rare item', HYBRID.replace('Rarity: Magic', 'Rarity: Rare'), 'not-magic', 'not-magic'],
    ['a magic item with no modifier header', HEADER, 'no-modifier-header', 'unidentified'],
    ['modifiers after an Unidentified line', `${HEADER}\n--------\nUnidentified\n--------\n{ Suffix Modifier "of X" (Tier: 1) — Life }\n+1(1-2) to maximum Life`, 'unidentified-with-modifiers', 'item-text-not-parsed'],
  ])('names the cause of %s', (_label, text, reason, cause) => {
    expect(parseItemText(text)).toMatchObject({ ok: false, reason });
    expect(decideTap({ text, localData, settings: present() })).toBe(cause);
  });

  it('names an item with the Unidentified line *unidentified*', () => {
    const text = `${HEADER}\n--------\nUnidentified`;
    expect(parseItemText(text)).toMatchObject({ ok: true, item: { identified: false } });
    expect(decideTap({ text, localData, settings: present() })).toBe('unidentified');
  });

  const SPIRIT = HYBRID.replace('+22(20-25) to maximum Life', '+22(20-25) to Spirit');
  const spiritEntry = (statId: string) => hybridEntry({ suffix: { kind: 'banded', statId, valueMin: 20, valueMax: 25 } });
  it.each([
    ['class-unmatched', GLOVES, {}],
    ['class-ambiguous', JEWEL, { bases: { jewel: { Sapphire: EMPTY_POOLS, Jewels: EMPTY_POOLS } } }],
    ['stat-unknown', HYBRID.replace('reduced Poison Duration on you', 'reduced Frobnication'), { tracked: [hybridEntry()] }],
    ['stat-ambiguous', SPIRIT, { tracked: [spiritEntry('explicit.stat_3981240776'), spiritEntry('explicit.stat_2704225257')] }],
  ] satisfies [string, string, LocalDataParts][])('names a resolve failure (%s) *Item Text not parsed*, never vendor (INV-15)', (reason, text, parts) => {
    const data = localDataWith(parts);
    const parsed = parseItemText(text);
    const tracked = data.set.tracked.entries;
    expect(parsed.ok && resolveItem(parsed.item, { classes: data.indices.classes, stats: data.indices.stats, tracked })).toMatchObject({ ok: false, reason });
    expect(decideTap({ text, localData: data, settings: present() })).toBe('item-text-not-parsed');
  });
});

describe("AD-40's causes 3, 5 and 6 (E02-REQ-19)", () => {
  const entry = hybridEntry();
  const localData = localDataWith({ tracked: [entry], dataset: [priced(entry, 2)] });

  it.each([
    ['no Local Data', undefined, present(), 'no-local-data'],
    ['no Settings Line', localData, ABSENT, 'no-settings-line'],
    ['an unreadable Settings Line', localData, UNREADABLE, 'settings-line-unreadable'],
    ['a recipe id not in recipes.json', localData, present({ recipeId: 'perfect' }), 'settings-line-unreadable'],
  ] as const)('names %s', (_label, data, settings, cause) => {
    expect(decideTap({ text: HYBRID, localData: data, settings })).toBe(cause);
  });

  it('names *one modifier* for a parsed, resolved magic item with one modifier', () => {
    expect(decideTap({ text: BODY_ARMOUR, localData, settings: present() })).toBe('one-modifier');
  });

  it('lets a held vendor yield to causes 5 and 6, as a Verdict is step 7', () => {
    const untracked = localDataWith();
    expect(decideTap({ text: HYBRID, localData: untracked, settings: ABSENT })).toBe('no-settings-line');
    expect(decideTap({ text: BODY_ARMOUR, localData: untracked, settings: present() })).toBe('one-modifier');
  });

  it('decides the sell rule without a Weights File', () => {
    const unweighted = localDataWith({ tracked: [entry], dataset: [priced(entry, 2)], withoutWeights: true });
    expect(decideTap({ text: HYBRID, localData: unweighted, settings: present() })).toBe('sell');
  });
});

describe('two causes at once: the earlier in AD-40 order (E02-REQ-19)', () => {
  it.each([
    { label: 'a parse failure and no Local Data', text: 'not an item', localData: undefined, settings: present(), cause: 'item-text-not-parsed' },
    { label: 'no Local Data and no Settings Line', text: HYBRID, localData: undefined, settings: ABSENT, cause: 'no-local-data' },
    { label: 'a resolve failure and no Settings Line', text: GLOVES, localData: localDataWith(), settings: ABSENT, cause: 'item-text-not-parsed' },
  ])('names $label', ({ text, localData, settings, cause }) => {
    expect(decideTap({ text, localData, settings })).toBe(cause);
  });
});
