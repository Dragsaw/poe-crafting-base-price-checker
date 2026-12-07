import type { DefenceLetter } from '@poe/contracts';

// The Item Text parser of AD-38: the advanced copy (GM-41) to the fields the sell rule reads.

export type ModifierSlot = 'prefix' | 'suffix';

/** One number as printed. `range` is absent when the copy shows none (GM-51). */
export interface NumberToken {
  readonly start: number;
  readonly end: number;
  readonly sign: '+' | '-' | '';
  readonly value: number;
  readonly range: readonly [number, number] | undefined;
}

export interface StatLine {
  readonly text: string;
  readonly tokens: readonly NumberToken[];
}

interface ParsedModifier {
  readonly slot: ModifierSlot;
  readonly name: string;
  readonly tier: number;
  readonly lines: readonly StatLine[];
}

export interface ParsedItem {
  readonly rarity: 'Magic';
  readonly itemClass: string;
  readonly name: string;
  readonly baseType: string;
  readonly itemLevel: number;
  readonly identified: boolean;
  readonly defences: ReadonlySet<DefenceLetter>;
  readonly modifiers: readonly ParsedModifier[];
}

export type ItemTextFailureReason =
  | 'empty'
  | 'malformed-header'
  | 'not-magic'
  | 'unknown-section'
  | 'no-item-level'
  | 'unknown-modifier-header'
  | 'modifier-without-lines'
  | 'duplicate-slot'
  | 'no-modifier-header'
  | 'unidentified-with-modifiers'
  | 'name-mismatch'
  | 'modifiers-in-trailing-section';

interface ItemTextFailure {
  readonly ok: false;
  readonly reason: ItemTextFailureReason;
  readonly detail: string;
}

export type ItemTextParse = ItemTextFailure | { readonly ok: true; readonly item: ParsedItem };

const SEPARATOR = '--------';
const ITEM_CLASS = /^Item Class: (.+)$/;
const RARITY = /^Rarity: (.+)$/;
const ITEM_LEVEL = /^Item Level: (\d+)$/;
const PROPERTY = /^([^:]+): .+$/;
const IMPLICIT_HEADER = /^\{ Implicit Modifier\b/;
const EXPLICIT_HEADER = /^\{ (Prefix|Suffix) Modifier "([^"]+)" \(Tier: (\d+)\)/;
const NUMBER = /(?<![\w.)])([+-]?)(\d+(?:\.\d+)?)(\([^)]*\))?/g;
const RANGE = /^\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)$/;
const UNIDENTIFIED = 'Unidentified';

/** The defence read from a property line's label alone (GM-46, GM-52). */
const DEFENCE_OF_LABEL: Readonly<Record<string, DefenceLetter>> = {
  Armour: 'str',
  'Evasion Rating': 'dex',
  'Energy Shield': 'int',
};

function fail(reason: ItemTextFailureReason, detail: string): ItemTextFailure {
  return { ok: false, reason, detail };
}

function sectionsOf(text: string): string[][] {
  const sections: string[][] = [[]];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trimEnd();
    if (trimmed === SEPARATOR) {
      sections.push([]);
    } else if (trimmed !== '') {
      sections.at(-1)?.push(trimmed);
    }
  }
  return sections.filter((section) => section.length > 0);
}

function rangeOf(bracket: string | undefined): readonly [number, number] | undefined {
  if (bracket === undefined) {
    return undefined;
  }
  const match = RANGE.exec(bracket);
  return match === null ? undefined : [Number(match[1]), Number(match[2])];
}

function tokensOf(text: string): NumberToken[] {
  return text
    .matchAll(NUMBER)
    .map((match) => {
      const [whole, sign = '', digits = '', bracket] = match;
      const magnitude = Number(digits);
      const range = rangeOf(bracket);
      const printed = range === undefined && bracket !== undefined ? whole.slice(0, -bracket.length) : whole;
      return {
        start: match.index,
        end: match.index + printed.length,
        sign: sign === '+' || sign === '-' ? sign : '',
        value: sign === '-' ? -magnitude : magnitude,
        range,
      } satisfies NumberToken;
    })
    .toArray();
}

interface Header {
  readonly itemClass: string;
  readonly name: string;
}

function readHeader(header: readonly string[]): Header | ItemTextFailure {
  const itemClass = ITEM_CLASS.exec(header[0] ?? '')?.[1];
  const rarity = RARITY.exec(header[1] ?? '')?.[1];
  if (itemClass === undefined || rarity === undefined) {
    return fail('malformed-header', header.join(' / '));
  }
  if (rarity !== 'Magic') {
    return fail('not-magic', rarity);
  }
  const name = header[2];
  return name === undefined || header.length !== 3 ? fail('malformed-header', header.join(' / ')) : { itemClass, name };
}

interface Properties {
  readonly defences: ReadonlySet<DefenceLetter>;
  readonly itemLevel: number;
  /** The sections after `Item Level`. */
  readonly after: readonly (readonly string[])[];
}

function addDefences(section: readonly string[], defences: Set<DefenceLetter>): ItemTextFailure | undefined {
  for (const line of section) {
    const label = PROPERTY.exec(line)?.[1];
    if (label === undefined) {
      return fail('unknown-section', line);
    }
    const letter = DEFENCE_OF_LABEL[label];
    if (letter !== undefined) {
      defences.add(letter);
    }
  }
  return undefined;
}

function readProperties(sections: readonly (readonly string[])[]): ItemTextFailure | Properties {
  const defences = new Set<DefenceLetter>();
  for (const [index, section] of sections.entries()) {
    const level = ITEM_LEVEL.exec(section[0] ?? '');
    if (level !== null && section.length === 1) {
      return { defences, itemLevel: Number(level[1]), after: sections.slice(index + 1) };
    }
    const failure = section[0]?.startsWith('Requires') === true ? undefined : addDefences(section, defences);
    if (failure !== undefined) {
      return failure;
    }
  }
  return fail('no-item-level', 'no Item Level section');
}

type MutableModifier = Omit<ParsedModifier, 'lines'> & { lines: StatLine[] };

function readModifierSection(section: readonly string[]): ItemTextFailure | { readonly modifiers: ParsedModifier[] } {
  const modifiers: MutableModifier[] = [];
  for (const line of section) {
    if (!line.startsWith('{')) {
      modifiers.at(-1)?.lines.push({ text: line, tokens: tokensOf(line) });
      continue;
    }
    const header = EXPLICIT_HEADER.exec(line);
    if (header === null) {
      return fail('unknown-modifier-header', line);
    }
    const [, slot = '', name = '', tier = ''] = header;
    modifiers.push({ slot: slot === 'Prefix' ? 'prefix' : 'suffix', name, tier: Number(tier), lines: [] });
  }
  const empty = modifiers.find((modifier) => modifier.lines.length === 0);
  return empty === undefined ? { modifiers } : fail('modifier-without-lines', empty.name);
}

interface Modifiers {
  readonly modifiers: readonly ParsedModifier[];
  readonly isIdentified: boolean;
}

/** Sections after the explicit one are trailing (GM-49), but one holding a modifier header would leave a partial item (INV-15). */
function readExplicit(
  section: readonly string[],
  trailing: readonly (readonly string[])[],
  isIdentified: boolean,
): ItemTextFailure | Modifiers {
  const late = trailing.flat().find((line) => line.startsWith('{'));
  if (late !== undefined) {
    return fail(EXPLICIT_HEADER.test(late) ? 'modifiers-in-trailing-section' : 'unknown-modifier-header', late);
  }
  const read = readModifierSection(section);
  return 'ok' in read ? read : { modifiers: read.modifiers, isIdentified };
}

/** A header inside the implicit section would drop that modifier unread (INV-15). */
function strayHeaderIn(section: readonly string[]): ItemTextFailure | undefined {
  const stray = section.slice(1).find((line) => line.startsWith('{'));
  return stray === undefined ? undefined : fail('unknown-modifier-header', stray);
}

/** The implicit section is skipped by its header, never its text (GM-50); after `Unidentified`, plain sections are trailing. */
function readModifiers(sections: readonly (readonly string[])[]): ItemTextFailure | Modifiers {
  let isIdentified = true;
  for (const [index, section] of sections.entries()) {
    const first = section[0] ?? '';
    if (IMPLICIT_HEADER.test(first)) {
      const stray = strayHeaderIn(section);
      if (stray !== undefined) {
        return stray;
      }
      continue;
    }
    if (first.startsWith('{')) {
      return readExplicit(section, sections.slice(index + 1), isIdentified);
    }
    if (!isIdentified) {
      continue;
    }
    if (first !== UNIDENTIFIED || section.length !== 1) {
      return fail('unknown-section', first);
    }
    isIdentified = false;
  }
  return { modifiers: [], isIdentified };
}

/** The name line less the modifier names, at their own ends only (GM-49). */
function baseTypeOf(name: string, modifiers: readonly ParsedModifier[]): string {
  let baseType = name;
  for (const modifier of modifiers) {
    if (modifier.slot === 'prefix' && baseType.startsWith(`${modifier.name} `)) {
      baseType = baseType.slice(modifier.name.length + 1);
    } else if (modifier.slot === 'suffix' && baseType.endsWith(` ${modifier.name}`)) {
      baseType = baseType.slice(0, -(modifier.name.length + 1));
    } else {
      return '';
    }
  }
  return baseType;
}

function checkModifiers({ modifiers, isIdentified }: Modifiers): ItemTextFailure | undefined {
  if (isIdentified && modifiers.length === 0) {
    return fail('no-modifier-header', 'a magic item with no explicit modifier and no Unidentified line');
  }
  if (!isIdentified && modifiers.length > 0) {
    return fail('unidentified-with-modifiers', 'an Unidentified line before explicit modifiers');
  }
  const slots = modifiers.map((modifier) => modifier.slot);
  return new Set(slots).size === slots.length ? undefined : fail('duplicate-slot', slots.join(', '));
}

export function parseItemText(text: string): ItemTextParse {
  const [section, ...rest] = sectionsOf(text);
  if (section === undefined) {
    return fail('empty', 'no text');
  }
  const header = readHeader(section);
  if ('ok' in header) {
    return header;
  }
  const properties = readProperties(rest);
  if ('ok' in properties) {
    return properties;
  }
  const read = readModifiers(properties.after);
  if ('ok' in read) {
    return read;
  }
  const failure = checkModifiers(read);
  if (failure !== undefined) {
    return failure;
  }
  const baseType = baseTypeOf(header.name, read.modifiers);
  if (baseType === '') {
    return fail('name-mismatch', header.name);
  }
  return {
    ok: true,
    item: {
      rarity: 'Magic',
      itemClass: header.itemClass,
      name: header.name,
      baseType,
      itemLevel: properties.itemLevel,
      identified: read.isIdentified,
      defences: properties.defences,
      modifiers: read.modifiers,
    },
  };
}
