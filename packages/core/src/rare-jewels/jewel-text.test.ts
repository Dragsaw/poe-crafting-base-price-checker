import { describe, expect, it } from 'vitest';

import { jewelText, statLineWordings } from './jewel-text.ts';

/** `packages/advisor/fixtures/magic-jewel.txt`, which `core` cannot import. */
const MAGIC_JEWEL = `Item Class: Jewels
Rarity: Magic
Sapphire of Success
--------
Item Level: 80
--------
{ Suffix Modifier "of Success" (Tier: 1) — Life }
Recover 1(1-2)% of maximum Life on Kill
--------
Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.`;

describe('the rebuilt text of a jewel (E06-REQ-03, E06-REQ-04)', () => {
  it('equals the real copied jewel, apart from the tags after the tier', () => {
    const [line = '', ...others] = statLineWordings('Recover #% of maximum Life on Kill', [[1, 2]]);
    expect(others).toEqual([]);
    expect(jewelText('Sapphire', [{ slot: 'suffix', affixName: 'of Success', line }])).toBe(MAGIC_JEWEL.replace(' — Life }', ' }'));
  });

  it('gives a rare jewel its base type on a line of its own', () => {
    const modifier = { slot: 'prefix', affixName: 'Flaming', line: 'x' } as const;
    const lines = jewelText('Ruby', [modifier, modifier]).split('\n');
    expect(lines[1]).toBe('Rarity: Rare');
    expect(lines[3]).toBe('Ruby');
  });
});

describe('the wordings of a stat line (E06-REQ-03)', () => {
  it.each([
    ['a fixed value has no range (GM-51)', 'Gain # Rage', [[1, 1]], ['Gain 1 Rage', 'Gain +1 Rage']],
    ['a negative roll reads `reduced` (GM-53)', '#% increased Potency', [[-6, -6]], ['6% reduced Potency']],
    ['a negative range is in reverse order (GM-53)', '#% increased Poison', [[-50, -46]], ['50(50-46)% reduced Poison']],
    ['a range across zero has both', '#% increased Poison', [[-5, 5]], ['0(-5-5)% increased Poison', '5(5--5)% reduced Poison']],
    ['a negative value keeps its sign in another text', '#% to Cold', [[-5, -3]], ['-5(-5--3)% to Cold']],
    ['a sign can stand in front', '#% to Cold', [[3, 5]], ['3(3-5)% to Cold', '+3(3-5)% to Cold']],
    ['a sign of the catalogue is not doubled', '+#% to Cold', [[3, 5]], ['+3(3-5)% to Cold']],
    ['each `#` has its own range', 'Adds # to #% of Life', [[1, 2], [3, 4]], ['Adds 1(1-2) to 3(3-4)% of Life', 'Adds +1(1-2) to 3(3-4)% of Life']],
    ['the game shows the second half of a markup', '#% increased [Crit|Critical] [Damage]', [[1, 2]], ['1(1-2)% increased Critical Damage']],
    ['a text without a value has one wording', 'Cannot be Frozen', [], ['Cannot be Frozen']],
  ] as const)('%s', (_, text, ranges, wordings) => {
    expect(statLineWordings(text, ranges)).toEqual(wordings);
  });

  it('keeps both signs open for a stat without a range (GM-70)', () => {
    expect(statLineWordings('#% increased Life')).toEqual(['1% increased Life', '1% reduced Life']);
    expect(() => statLineWordings('#% increased Life', [[1, 2], [3, 4]])).toThrow(/1 values and 2 ranges/);
  });
});
