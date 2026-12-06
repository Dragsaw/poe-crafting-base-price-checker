import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { parseItemText } from './item-text.ts';
import type { ItemTextParse, ParsedItem } from './item-text.ts';

const CAPTURES = ['magic-body-armour', 'magic-jewel', 'magic-crossbow', 'magic-body-armour-hybrid'] as const;

/** LF, whatever the checkout wrote; each test builds the CRLF form from it. */
function capture(name: (typeof CAPTURES)[number]): string {
  return readFileSync(new URL(`../../fixtures/${name}.txt`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
}

function parsed(text: string): ParsedItem {
  const result = parseItemText(text);
  if (!result.ok) {
    throw new Error(`${result.reason}: ${result.detail}`);
  }
  return result.item;
}

function reasonOf(result: ItemTextParse): string | undefined {
  return result.ok ? undefined : result.reason;
}

describe('the four captures', () => {
  it('names every committed capture, so a new one needs an expectation', () => {
    const files = readdirSync(new URL('../../fixtures/', import.meta.url)).filter((file) => file.endsWith('.txt'));
    expect(new Set(files)).toEqual(new Set(CAPTURES.map((name) => `${name}.txt`)));
  });

  it('reads the body armour: header, defences by label, one suffix with a decimal value and range', () => {
    const item = parsed(capture('magic-body-armour'));
    expect(item).toMatchObject({
      rarity: 'Magic',
      itemClass: 'Body Armours',
      name: "Hawker's Jacket of Convalescence",
      baseType: "Hawker's Jacket",
      itemLevel: 65,
      identified: true,
    });
    expect(item.defences).toEqual(new Set(['dex', 'int']));
    expect(item.modifiers).toHaveLength(1);
    expect(item.modifiers[0]).toMatchObject({ slot: 'suffix', name: 'of Convalescence', tier: 5 });
    expect(item.modifiers[0]?.lines).toEqual([
      {
        text: '14.6(13.1-18) Life Regeneration per second',
        tokens: [{ start: 0, end: 13, sign: '', value: 14.6, range: [13.1, 18] }],
      },
    ]);
  });

  it('reads the jewel and skips its instruction section', () => {
    const item = parsed(capture('magic-jewel'));
    expect(item).toMatchObject({ itemClass: 'Jewels', baseType: 'Sapphire', itemLevel: 80 });
    expect(item.defences.size).toBe(0);
    expect(item.modifiers).toHaveLength(1);
    expect(item.modifiers[0]).toMatchObject({ slot: 'suffix', tier: 1 });
    expect(item.modifiers[0]?.lines.map((line) => line.text)).toEqual(['Recover 1(1-2)% of maximum Life on Kill']);
  });

  it('reads the crossbow: the implicit is no modifier, two values keep their own ranges, a bare value has none', () => {
    const item = parsed(capture('magic-crossbow'));
    expect(item).toMatchObject({ itemClass: 'Crossbows', baseType: 'Twin Crossbow', itemLevel: 65 });
    expect(item.modifiers.map((modifier) => [modifier.slot, modifier.tier])).toEqual([
      ['prefix', 8],
      ['suffix', 3],
    ]);
    expect(item.modifiers.flatMap((modifier) => modifier.lines.map((line) => line.text))).not.toContain(
      'Loads an additional bolt',
    );
    expect(item.modifiers[0]?.lines[0]?.tokens.map(({ value, range }) => [value, range])).toEqual([
      [3, [1, 3]],
      [36, [31, 43]],
    ]);
    expect(item.modifiers[1]?.lines[0]?.tokens.map(({ value, range }) => [value, range])).toEqual([[3, undefined]]);
  });

  it('reads the hybrid body armour: (augmented) defences, a two-line prefix, a reduced suffix as printed', () => {
    const item = parsed(capture('magic-body-armour-hybrid'));
    expect(item).toMatchObject({ baseType: 'Trailblazer Armour', name: "Brute's Trailblazer Armour of the Cure" });
    expect(item.defences).toEqual(new Set(['str', 'dex']));
    expect(item.modifiers[0]).toMatchObject({ slot: 'prefix', name: "Brute's", tier: 4 });
    expect(item.modifiers[0]?.lines.map((line) => line.tokens[0]?.sign)).toEqual(['', '+']);
    expect(item.modifiers[1]?.lines[0]?.tokens).toEqual([{ start: 0, end: 9, sign: '', value: 46, range: [50, 46] }]);
  });

  it.each(CAPTURES)('%s parses the same with LF and with CRLF', (name) => {
    const lf = capture(name);
    expect(parseItemText(lf.replaceAll('\n', '\r\n'))).toEqual(parseItemText(lf));
    expect(parseItemText(lf).ok).toBe(true);
  });

  it('skips a trailing section after the modifiers', () => {
    const lf = capture('magic-body-armour');
    expect(parseItemText(`${lf.trimEnd()}\n--------\nCorrupted\n`)).toEqual(parseItemText(lf));
  });
});

const UNIDENTIFIED = `Item Class: Body Armours
Rarity: Magic
Hawker's Jacket
--------
Evasion Rating: 237
Energy Shield: 73
--------
Item Level: 65
--------
Unidentified
`;

describe('identification (GM-54, A-7)', () => {
  it('marks a magic text with an Unidentified line and no modifier header as unidentified', () => {
    const item = parsed(UNIDENTIFIED);
    expect(item).toMatchObject({ identified: false, modifiers: [], baseType: "Hawker's Jacket" });
  });

  it('skips a trailing instruction section after the Unidentified line', () => {
    const jewel = [
      'Item Class: Jewels',
      'Rarity: Magic',
      'Sapphire',
      '--------',
      'Item Level: 80',
      '--------',
      'Unidentified',
      '--------',
      'Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.',
      '',
    ].join('\n');
    expect(parsed(jewel)).toMatchObject({ identified: false, modifiers: [], baseType: 'Sapphire' });
  });

  it('fails a magic text with neither a modifier header nor an Unidentified line', () => {
    expect(reasonOf(parseItemText(UNIDENTIFIED.replace('Unidentified\n', '')))).toBe('no-modifier-header');
  });
});

describe('a text the parser does not know is a typed failure (INV-15)', () => {
  const bodyArmour = capture('magic-body-armour');

  it.each([
    ['an empty string', '', 'empty'],
    ['blank lines only', '\n\n', 'empty'],
    ['a rare item', bodyArmour.replace('Rarity: Magic', 'Rarity: Rare'), 'not-magic'],
    ['two name lines', bodyArmour.replace('Convalescence\n', 'Convalescence\nHawker Jacket\n'), 'malformed-header'],
    ['no header', 'Hello world', 'malformed-header'],
    [
      'an unknown { … } header',
      bodyArmour.replace('{ Suffix Modifier "of Convalescence" (Tier: 5) — Life }', '{ Foo Modifier }'),
      'unknown-modifier-header',
    ],
    [
      'an unknown section before the modifiers',
      bodyArmour.replace('Item Level: 65\n--------\n', 'Item Level: 65\n--------\nCorrupted\n--------\n'),
      'unknown-section',
    ],
    ['no Item Level', 'Item Class: Jewels\nRarity: Magic\nSapphire\n', 'no-item-level'],
    [
      'a modifier name the name line does not carry',
      bodyArmour.replace('"of Convalescence"', '"of the Cure"'),
      'name-mismatch',
    ],
    [
      'a modifier header with no stat line',
      bodyArmour.replace('14.6(13.1-18) Life Regeneration per second\n', ''),
      'modifier-without-lines',
    ],
    [
      'two suffixes',
      bodyArmour.replace(
        'per second\n',
        'per second\n{ Suffix Modifier "of Convalescence" (Tier: 5) — Life }\n14.6(13.1-18) Life Regeneration per second\n',
      ),
      'duplicate-slot',
    ],
    [
      'an Unidentified section before the explicit section',
      bodyArmour.replace('Item Level: 65\n--------\n', 'Item Level: 65\n--------\nUnidentified\n--------\n'),
      'unidentified-with-modifiers',
    ],
    [
      'a modifier header in a trailing section',
      `${bodyArmour.trimEnd()}\n--------\n{ Prefix Modifier "Hawker's" (Tier: 1) — Life }\n+5 to maximum Life\n`,
      'modifiers-in-trailing-section',
    ],
    [
      'an unknown { … } header in a trailing section',
      `${bodyArmour.trimEnd()}\n--------\n{ Foo Modifier }\nSome line\n`,
      'unknown-modifier-header',
    ],
    [
      'an explicit header inside the implicit section',
      capture('magic-crossbow').replace(
        'Loads an additional bolt\n',
        'Loads an additional bolt\n{ Suffix Modifier "of Restoration" (Tier: 3) — Life }\nGrants 3 Life per Enemy Hit\n',
      ),
      'unknown-modifier-header',
    ],
    [
      'a line that is no property before Item Level',
      bodyArmour.replace('Requires: Level 62', 'Corrupted\n--------\nRequires: Level 62'),
      'unknown-section',
    ],
  ])('%s', (_label, text, reason) => {
    const result = parseItemText(text);
    expect(result).toMatchObject({ ok: false, reason });
    expect(result).not.toHaveProperty('item');
  });
});
