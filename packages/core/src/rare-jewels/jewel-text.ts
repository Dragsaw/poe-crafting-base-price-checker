import type { RareJewelType } from '@poe/contracts';

import type { Slot } from '../probability.ts';

/** The item text of a jewel, rebuilt in the layout of a real copy (GM-41, GM-49). */

export type ValueRange = readonly [min: number, max: number];

export interface RebuiltModifier {
  readonly slot: Slot;
  readonly affixName: string;
  /** One wording of the stat line. */
  readonly line: string;
}

/** One possible print of a number; a negative `increased` also changes the text after it (GM-53). */
interface PrintedNumber {
  readonly digits: string;
  readonly isReduced: boolean;
}

const MARKUP = /\[(?:[^[\]|]*\|)?([^[\]|]*)\]/g;
/** After these words the game prints no `+`. After any other text it can, because the catalogue drops the sign. */
const NEVER_SIGNED = /^% (?:increased|reduced|more|less|faster|slower|of)\b/;
const INCREASED = /^% increased\b/;

/** A tier range of one number shows no range (GM-51). */
function withRange(value: number, [from, to]: ValueRange): string {
  return from === to ? String(value) : `${String(value)}(${String(from)}-${String(to)})`;
}

/** A stat that the Weights File does not list has no range, so each sign stays possible. */
const UNKNOWN_RANGES: readonly ValueRange[] = [[1, 1], [-1, -1]];

function negativePrint([min, max]: ValueRange, after: string): PrintedNumber {
  return INCREASED.test(after)
    ? { digits: withRange(-min, [-min, -max]), isReduced: true }
    : { digits: withRange(min, [min, max]), isReduced: false };
}

function printsOf(range: ValueRange | undefined, before: string, after: string): PrintedNumber[] {
  if (range === undefined) {
    return UNKNOWN_RANGES.flatMap((known) => printsOf(known, before, after));
  }
  const [min, max] = range;
  const prints: PrintedNumber[] = [];
  if (max >= 0) {
    const digits = withRange(Math.max(min, 0), range);
    prints.push({ digits, isReduced: false });
    if (!NEVER_SIGNED.test(after) && !before.endsWith('+')) {
      prints.push({ digits: `+${digits}`, isReduced: false });
    }
  }
  if (min < 0) {
    prints.push(negativePrint(range, after));
  }
  return prints;
}

/** Each wording that the game can print for a catalogue text, with one tier range for each `#`. */
export function statLineWordings(catalogueText: string, ranges?: readonly ValueRange[]): readonly string[] {
  const [first = '', ...rest] = catalogueText.replaceAll(MARKUP, '$1').split('#');
  if (ranges !== undefined && ranges.length !== rest.length) {
    throw new Error(`jewel text: "${catalogueText}" has ${String(rest.length)} values and ${String(ranges.length)} ranges`);
  }
  let wordings = [first];
  for (const [index, after] of rest.entries()) {
    wordings = wordings.flatMap((before) =>
      printsOf(ranges?.[index], before, after).map(
        ({ digits, isReduced }) => `${before}${digits}${isReduced ? after.replace('increased', 'reduced') : after}`,
      ),
    );
  }
  return [...new Set(wordings)];
}

const SEPARATOR = '--------';
const INSTRUCTION = 'Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.';
/** The name of a rare jewel is random, and no list of the names exists. */
const UNKNOWN_RARE_NAME = '?';

const SLOT_WORDS: Readonly<Record<Slot, string>> = { prefix: 'Prefix', suffix: 'Suffix' };

/** The header without its tags: the repository has no source for the tags of each modifier. */
function modifierHeader({ slot, affixName }: RebuiltModifier): string {
  return `{ ${SLOT_WORDS[slot]} Modifier "${affixName}" (Tier: 1) }`;
}

/** The lines that one modifier adds to a rare jewel. */
export function modifierLines(modifier: RebuiltModifier): readonly string[] {
  return [modifierHeader(modifier), modifier.line];
}

function nameLines(jewelType: RareJewelType, modifiers: readonly RebuiltModifier[]): string[] {
  const prefixes = modifiers.filter(({ slot }) => slot === 'prefix').map(({ affixName }) => affixName);
  const suffixes = modifiers.filter(({ slot }) => slot === 'suffix').map(({ affixName }) => affixName);
  return prefixes.length > 1 || suffixes.length > 1
    ? ['Rarity: Rare', UNKNOWN_RARE_NAME, jewelType]
    : ['Rarity: Magic', [...prefixes, jewelType, ...suffixes].join(' ')];
}

/** The whole text of a jewel with these modifiers. */
export function jewelText(jewelType: RareJewelType, modifiers: readonly RebuiltModifier[]): string {
  return [
    'Item Class: Jewels',
    ...nameLines(jewelType, modifiers),
    SEPARATOR,
    'Item Level: 80',
    SEPARATOR,
    ...modifiers.flatMap((modifier) => modifierLines(modifier)),
    SEPARATOR,
    INSTRUCTION,
  ].join('\n');
}

/** A guess, because no source lists the tags: one too many costs a piece, and a missing one marks wrong jewels. */
const TAG_WORDS =
  'Ailment, Area, Armour, Attack, Attribute, Aura, Bleed, Block, Caster, Chaos, Charm, Cold, Critical, Curse, Damage, Defences, Elemental, ' +
  'Energy Shield, Evasion, Fire, Flask, Freeze, Ignite, Life, Lightning, Mana, Minion, Physical, Poison, Resistance, Shock, Speed, Totem';

/** The lines of a jewel that say nothing about its modifiers. No piece may match one of them (AD-53). */
export const FIXED_JEWEL_LINES: readonly string[] = [
  'Item Class: Jewels',
  'Rarity: Magic',
  'Rarity: Rare',
  'Ruby',
  'Emerald',
  'Sapphire',
  'Item Level: 80',
  ...['Prefix', 'Suffix', 'Crafted Prefix', 'Fractured Prefix', 'Desecrated Prefix', 'Implicit'].map(
    (kind) => `{ ${kind} Modifier "" (Tier: 1) — ${TAG_WORDS} }`,
  ),
  INSTRUCTION,
  'Corrupted',
  'Mirrored',
  'Unidentified',
  'Fractured Item',
  'Note: ~price 1 exalted',
  'Note: ~b/o 1 divine',
];
