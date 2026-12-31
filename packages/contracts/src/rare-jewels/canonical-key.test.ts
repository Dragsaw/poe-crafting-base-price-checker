import { describe, expect, it } from 'vitest';

import { rareJewelCanonicalKey } from './canonical-key';
import type { RareJewelTrackedEntry } from './tracked-file';

const A = 'explicit.stat_1';
const B = 'explicit.stat_2';
const C = 'explicit.stat_3';

describe('rareJewelCanonicalKey', () => {
  it('serialises the present search, the jewel type and the sorted stat ids (AD-47, INV-23)', () => {
    expect(rareJewelCanonicalKey({ jewelType: 'Ruby', statIds: [C, A, B] })).toBe(
      '["rare-jewel-min3","Ruby","explicit.stat_1","explicit.stat_2","explicit.stat_3"]',
    );
  });

  it('gives one key for every order of the stat ids, and leaves its input alone', () => {
    const keys = [[A, B, C], [A, C, B], [B, A, C], [B, C, A], [C, A, B], [C, B, A]].map((statIds) => rareJewelCanonicalKey({ jewelType: 'Ruby', statIds }));
    expect(new Set(keys).size).toBe(1);

    const statIds = [C, B, A];
    rareJewelCanonicalKey({ jewelType: 'Ruby', statIds });
    expect(statIds).toEqual([C, B, A]);
  });

  it('ignores tags, split and status', () => {
    const active: RareJewelTrackedEntry = {
      kind: 'rare-jewel-3mod',
      jewelType: 'Ruby',
      split: '2P+1S',
      statIds: [A, B, C],
      archetypeTags: ['one'],
      status: 'active',
    };
    const pruned: RareJewelTrackedEntry = { ...active, split: '1P+2S', archetypeTags: ['two'], status: 'pruned', prunedReason: 'clash' };
    expect(rareJewelCanonicalKey(pruned)).toBe(rareJewelCanonicalKey(active));
  });

  it('keeps two jewel types apart', () => {
    expect(rareJewelCanonicalKey({ jewelType: 'Emerald', statIds: [A, B, C] })).not.toBe(rareJewelCanonicalKey({ jewelType: 'Ruby', statIds: [A, B, C] }));
  });
});
