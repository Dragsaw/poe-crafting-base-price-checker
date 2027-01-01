import { expect, it } from 'vitest';

import { countInAllGroups, kindsInAllGroups } from './kind-count.ts';
import { legalKinds } from './legal-kinds.ts';
import { seededRandom } from './seeded-random.ts';
import { smallPool } from './stash-test-support.ts';

const firstThree = (seed: number): number[] => {
  const random = seededRandom(seed);
  return [random(), random(), random()];
};

it('repeats its numbers for the same seed, and gives others for another', () => {
  expect(firstThree(53)).toEqual(firstThree(53));
  expect(firstThree(53)).not.toEqual(firstThree(54));
  expect(firstThree(53).every((value) => value >= 0 && value < 1)).toBe(true);
});

it('counts the kinds of a mask without a walk over them', () => {
  const pool = smallPool(6, 5);
  const slots = pool.modifiers.map(({ slot }) => slot);
  const kinds: number[][] = [];
  legalKinds(pool).forEach((...kind) => {
    kinds.push(kind);
  });
  expect(kinds).toHaveLength(150);
  const random = seededRandom(7);
  for (const groupCount of [0, 1, 2, 3, 4]) {
    const masks = pool.modifiers.map(() => Math.floor(random() * 2 ** groupCount));
    expect(kindsInAllGroups(masks, slots, groupCount)).toBe(countInAllGroups(masks, kinds, groupCount));
  }
  expect(kindsInAllGroups(pool.modifiers.map(() => 0), slots, 0, [true])).toBe(100);
});

it('builds only jewels that can exist (GM-15, GM-16, GM-67)', () => {
  // p0 is modifier 0, p1 is 1, s0 is 3 and s1 is 4.
  const kinds = legalKinds(smallPool(3, 3, { excludedPairs: [['p0', 'p1'], ['p2', 's0']] }));
  const all: string[] = [];
  kinds.forEach((...kind) => {
    all.push(kind.join(' '));
  });
  expect(all).toEqual(['0 2 4 5', '1 2 4 5']);
  expect([[0, 1, 3], [2, 3, 4], [3, 4, 5], [0, 2, 4]].map((held) => kinds.canHold(held))).toEqual([false, false, false, true]);
  expect(kinds.holding([[0, 2, 4], [0, 2, 5]])).toEqual([[0, 2, 4, 5]]);
});
