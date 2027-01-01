import { describe, expect, it } from 'vitest';

import type { JewelPoolModifier } from './jewel-pool.ts';
import { searchPieces } from './search-pieces.ts';

const modifier = (wordings: readonly string[], affixName = 'Qqqq'): JewelPoolModifier => ({ slot: 'prefix', statId: wordings[0] ?? '', affixName, wordings });
const setsOf = (...modifiers: readonly JewelPoolModifier[]) => searchPieces({ modifiers }).map((piece) => piece.modifiers);
const textOf = (modifiers: readonly JewelPoolModifier[], indexes: readonly number[]) =>
  searchPieces({ modifiers }).find((piece) => piece.modifiers.join(',') === indexes.join(','))?.text;

describe('searchPieces (AD-53, E06-REQ-03)', () => {
  it('keeps the shortest piece for each set, of four characters with a space and five without', () => {
    const pool = [modifier(['8(8-12)% zig zag']), modifier(['8(8-12)% zigzag'])];
    expect(searchPieces({ modifiers: pool })).toEqual([
      { text: 'g za', modifiers: [0] },
      { text: 'igzag', modifiers: [1] },
    ]);
  });

  it('uses the anchors only where the plain part says less', () => {
    const pool = [modifier(['8% hopping']), modifier(['8% hopping mad']), modifier(['Frogs are hopping'])];
    expect(textOf(pool, [0, 2])).toBe('pping$');
    expect(textOf(pool, [0, 1])).toBe(String.raw`^\d.+hoppi`);
    expect(textOf(pool, [0])).toBe(String.raw`^\d.+pping$`);
  });

  it('matches each wording of a line or none', () => {
    const signed = [modifier(['8% to hopping', '+8% to hopping']), modifier(['Frogs are hopping'])];
    expect(searchPieces({ modifiers: signed }).filter(({ text }) => text.startsWith('^'))).toEqual([]);
    const flipped = [modifier(['8% increased yodel', '8% reduced yodel'])];
    expect(textOf(flipped, [0])).toBe('d yo');
    expect(setsOf(modifier(['8% xylem', '8% yodel']))).toEqual([]);
  });

  // The `+` and the `!` leave no place for an anchor, which would make the piece safe.
  it.each([
    ['the item class', '+8% jewels!'],
    ['the rarity', '+8% magic!'],
    ['a type word', '+8% emerald!'],
    ['a header word', '+8% prefix!'],
    ['a tag', '+8% lightning!'],
    ['the instruction', '+8% passive!'],
    ['a state of the item', '+8% corrupted!'],
  ])('refuses a piece of %s', (_, line) => {
    expect(setsOf(modifier([line]))).toEqual([]);
  });

  it('refuses a piece of an affix name, unless the line of that modifier holds it too', () => {
    const named = modifier(['8% xylem'], 'Yodel');
    expect(setsOf(modifier(['+8% yodel!']), named)).toEqual([[1]]);
    expect(setsOf(modifier(['+8% yodel!'], 'Yodel'))).toEqual([[0]]);
  });
});
