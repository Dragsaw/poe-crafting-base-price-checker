import { describe, expect, it } from 'vitest';

import { rareJewelStatSlots } from './stat-slot';

describe('rareJewelStatSlots', () => {
  it('reads the slot of a stat from the pools of its jewel type', () => {
    const slotOf = rareJewelStatSlots([
      { jewelType: 'Ruby', prefixStatIds: ['a'], suffixStatIds: ['b'] },
      { jewelType: 'Ruby', prefixStatIds: ['a', 'c'], suffixStatIds: [] },
      { jewelType: 'Emerald', prefixStatIds: ['b'], suffixStatIds: ['a'] },
    ]);
    expect(['a', 'b', 'c'].map((statId) => slotOf('Ruby', statId))).toEqual(['prefix', 'suffix', 'prefix']);
    expect(['a', 'b'].map((statId) => slotOf('Emerald', statId))).toEqual(['suffix', 'prefix']);
  });

  it('gives no slot to a stat that no pool of the type holds', () => {
    const slotOf = rareJewelStatSlots([{ jewelType: 'Ruby', prefixStatIds: ['a'], suffixStatIds: [] }]);
    expect(slotOf('Ruby', 'z')).toBeUndefined();
    expect(slotOf('Sapphire', 'a')).toBeUndefined();
  });

  it('gives no slot to a stat in both slots of one type, however often it returns', () => {
    const slotOf = rareJewelStatSlots([
      { jewelType: 'Ruby', prefixStatIds: ['a'], suffixStatIds: ['a'] },
      { jewelType: 'Ruby', prefixStatIds: ['a'], suffixStatIds: [] },
    ]);
    expect(slotOf('Ruby', 'a')).toBeUndefined();
  });
});
