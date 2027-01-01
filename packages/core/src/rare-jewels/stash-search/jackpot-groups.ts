import { candidateGroups } from './candidate-groups.ts';
import { compose } from './compose-groups.ts';
import type { Composition } from './compose-groups.ts';
import type { SearchSpace } from './search-space.ts';
import { seededRandom } from './seeded-random.ts';
import type { SeededRandom } from './seeded-random.ts';

const SEED = 53;
const TRIES = 80;
const CANDIDATES = 40;
/** How many groups may fail to fit before a list of triples counts as too long. */
const FIT_TRIES = 30;

const firstTriples = (count: number): readonly number[] => Array.from({ length: count }, (_, index) => index);

/** The longest start of the list that one group within the room can hold. The list has the highest price first. */
function countThatFits(space: SearchSpace, room: number, random: SeededRandom): number {
  const isFitting = (count: number): boolean => candidateGroups(space, firstTriples(count), random, FIT_TRIES).some(({ characters }) => characters <= room);
  let fitting = 0;
  let tooLong = space.triples.length + 1;
  while (tooLong - fitting > 1) {
    // The whole list first: it nearly always fits.
    const middle = tooLong > space.triples.length ? space.triples.length : Math.floor((fitting + tooLong) / 2);
    if (isFitting(middle)) {
      fitting = middle;
    } else {
      tooLong = middle;
    }
  }
  return fitting;
}

/** Holds as many triples as fit, the lowest price dropped first, and marks as few other kinds as it can. */
export function jackpotGroups(space: SearchSpace, room: number): Composition | undefined {
  const random = seededRandom(SEED);
  const count = countThatFits(space, room, random);
  let best: Composition | undefined;
  for (let attempt = 0; attempt < TRIES && count > 0; attempt++) {
    const candidates = candidateGroups(space, firstTriples(count), random, CANDIDATES);
    const composition = compose(candidates, space.slots, room, () => false);
    if (composition !== undefined && (best === undefined || composition.marked < best.marked)) {
      best = composition;
    }
  }
  return best;
}
