import { describe, expect, it } from 'vitest';

import { smallPool } from './stash-test-support.ts';
import { isFoundInEachWording } from './text-check.ts';
import { groupTests, isMarkedBy } from './text-match.ts';

const isMarked = (text: string, item: string): boolean => isMarkedBy(groupTests(text), item);

/** The results of the in-game test, texts 1, 4 and 5 (GM-77, GM-81, GM-82). */
describe('the rules of the stash box', () => {
  const attack = 'Emerald\nItem Level: 80\n{ Suffix Modifier "of Alacrity" (Tier: 1) }\n3(2-4)% increased Attack Speed';
  const other = 'Emerald\nItem Level: 80\n{ Suffix Modifier "of Night" (Tier: 1) }\n12(10-15)% increased Shade duration';

  it('needs each group, and one choice of a group', () => {
    expect(isMarked('emerald "m lev"', attack)).toBe(true);
    expect(isMarked('ruby "m lev"', attack)).toBe(false);
    expect(isMarked('emerald "zzzz|ck sp"', attack)).toBe(true);
    expect(isMarked('emerald "zzzz"', attack)).toBe(false);
  });

  it('binds the anchors of each choice to one line', () => {
    const text = String.raw`emerald "ent speed$|^\d.+ck speed$"`;
    expect([attack, other].map((item) => isMarked(text, item))).toEqual([true, false]);
    expect(isMarked(String.raw`emerald "^\d.+x modifier"`, attack)).toBe(false);
  });
});

it('calls a triple found only when each wording of its lines is marked', () => {
  const pool = smallPool(2, 1);
  const two = { ...pool, modifiers: pool.modifiers.map((modifier) => ({ ...modifier, wordings: ['9% increased Yodel', '9% reduced Yodel'] })) };
  expect(isFoundInEachWording('ruby "d yodel"', two, [0, 1, 2])).toBe(true);
  expect(isFoundInEachWording('ruby "ased yodel"', two, [0, 1, 2])).toBe(false);
});
