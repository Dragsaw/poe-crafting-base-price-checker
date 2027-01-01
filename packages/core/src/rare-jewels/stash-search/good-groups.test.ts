import { expect, it } from 'vitest';

import { searchPieces } from '../search-pieces.ts';
import { goodGroups } from './good-groups.ts';
import { countInAllGroups } from './kind-count.ts';
import { legalKinds } from './legal-kinds.ts';
import { searchSpace } from './search-space.ts';
import { smallPool } from './stash-test-support.ts';

it('keeps the share when more groups would remove the kinds that are worth it (OQ-56)', () => {
  const pool = smallPool(6, 6);
  const held = [0, 1, 6];
  // Each worth kind lacks a modifier of the triple, so a text that marks the triple alone has a share of 0.
  const worthKinds: (readonly number[])[] = [];
  legalKinds(pool).forEach((...kind) => {
    if (held.some((modifier) => !kind.includes(modifier))) {
      worthKinds.push(kind);
    }
  });
  const space = searchSpace(pool, searchPieces(pool), [held]);
  const found = goodGroups(space, { prices: [1], worthKinds, share: 0.2, room: 246 });
  const { groups = [], masks = [], marked = 0 } = found ?? {};
  expect(groups.length).toBeGreaterThan(0);
  expect(countInAllGroups(masks, worthKinds, groups.length) / marked).toBeGreaterThanOrEqual(0.2);
});
