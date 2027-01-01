import { expect, it } from 'vitest';

import type { Slot } from '../../probability.ts';
import { compose } from './compose-groups.ts';
import { seededRandom } from './seeded-random.ts';

it('stops at ten groups, also when one more would help and fits (GM-77)', () => {
  const random = seededRandom(1);
  const slots = Array.from({ length: 40 }, (_, modifier): Slot => (modifier < 20 ? 'prefix' : 'suffix'));
  // Each group misses about half of the modifiers, so each one removes kinds.
  const candidates = Array.from({ length: 20 }, (_, piece) => ({ pieces: [piece], matches: slots.map(() => random() < 0.5), characters: 9 }));
  expect(compose(candidates, slots, { room: 1000 })?.groups).toHaveLength(10);
  expect(compose(candidates, slots, { room: 40 })?.groups).toHaveLength(4);
  expect(compose(candidates, slots, { room: 1000, isEnough: ({ groups }) => groups.length === 2 })?.groups).toHaveLength(2);
});
