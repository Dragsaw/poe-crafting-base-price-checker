import { candidateGroups } from './candidate-groups.ts';
import type { CandidateGroup } from './candidate-groups.ts';
import { compose } from './compose-groups.ts';
import type { Composition } from './compose-groups.ts';
import type { SearchSpace } from './search-space.ts';
import { seededRandom } from './seeded-random.ts';
import type { SeededRandom } from './seeded-random.ts';

const SEED = 53;
const TRIES = 80;
const CANDIDATES = 40;
/** How many groups may fail to fit before a list of triples counts as too long. */
const FIT_TRIES = 100;

const firstTriples = (count: number): readonly number[] => Array.from({ length: count }, (_, index) => index);

interface Fit {
  readonly count: number;
  /** One group that holds the first `count` triples. */
  readonly group: CandidateGroup;
}

/** The longest start of the list that a group within the room was found for. The list has the highest price first. */
function longestFit(space: SearchSpace, room: number, random: SeededRandom): Fit | undefined {
  const fitOf = (count: number): Fit | undefined => {
    const group = candidateGroups(space, firstTriples(count), random, FIT_TRIES).find(({ characters }) => characters <= room);
    return group && { count, group };
  };
  const all = space.triples.length;
  // The whole list first: it nearly always fits.
  let fit = all === 0 ? undefined : fitOf(all);
  let tooLong = fit === undefined ? all : all + 1;
  while (tooLong - (fit?.count ?? 0) > 1) {
    const middle = Math.floor(((fit?.count ?? 0) + tooLong) / 2);
    const next = fitOf(middle);
    fit = next ?? fit;
    tooLong = next === undefined ? middle : tooLong;
  }
  return fit;
}

/** Holds as many triples as fit, the lowest price dropped first, and marks as few other kinds as it can. */
export function jackpotGroups(space: SearchSpace, room: number): Composition | undefined {
  const random = seededRandom(SEED);
  const fit = longestFit(space, room, random);
  let best: Composition | undefined;
  for (let attempt = 0; fit !== undefined && attempt < TRIES; attempt++) {
    const candidates = [fit.group, ...candidateGroups(space, firstTriples(fit.count), random, CANDIDATES)];
    const composition = compose(candidates, space.slots, { room });
    if (composition !== undefined && (best === undefined || composition.marked < best.marked)) {
      best = composition;
    }
  }
  return best;
}
