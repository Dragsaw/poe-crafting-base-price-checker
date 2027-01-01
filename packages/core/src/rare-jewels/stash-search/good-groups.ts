import { candidateGroups, groupOf } from './candidate-groups.ts';
import { charactersOf, compose, compositionOf } from './compose-groups.ts';
import type { Composition } from './compose-groups.ts';
import { countInAllGroups, isInAllGroups, kindsInAllGroups } from './kind-count.ts';
import type { SearchSpace } from './search-space.ts';
import { seededRandom } from './seeded-random.ts';
import type { SeededRandom } from './seeded-random.ts';

const SEED = 54;
const PASSES = 10;
const CANDIDATES = 30;
const TIGHTENING_CANDIDATES = 150;
/** Full rebuilds that one pass may lose before it only repairs. A rebuild costs more on a long list, so a long list gets fewer. */
const MAX_FAILED_REBUILDS = 30;
const MAX_REBUILT_TRIPLES = 9000;
/** How far a price may move in the order of a later pass. */
const ORDER_SPREAD = 0.6;

export interface GoodSearchGoal {
  /** The price of each triple of the space, highest first. */
  readonly prices: readonly number[];
  /** Each kind that holds a triple of the space, as modifier indexes. */
  readonly worthKinds: readonly (readonly number[])[];
  /** The share of marked kinds that has to be worth the threshold. */
  readonly share: number;
  readonly room: number;
}

interface Search {
  readonly space: SearchSpace;
  readonly goal: GoodSearchGoal;
  readonly random: SeededRandom;
}

function hasShare({ groups, masks, marked }: Composition, { worthKinds, share }: GoodSearchGoal): boolean {
  return countInAllGroups(masks, worthKinds, groups.length) >= share * marked;
}

/** One more piece in a group, so that it holds the triple, for the fewest added kinds and characters. `undefined` when none fits. */
function widened({ space, goal }: Search, { groups, masks, marked }: Composition, at: number, triple: number): Composition | undefined {
  const room = goal.room - charactersOf(groups);
  // One more character for the sign between two pieces.
  const addedBy = (index: number): number => (space.pieces[index]?.text.length ?? 0) + 1;
  const pieces = (space.piecesOfTriple[triple] ?? []).filter((index) => addedBy(index) <= room);
  const costs = pieces.map((index) => {
    const nextMasks = [...masks];
    const modifiers = space.pieces[index]?.modifiers ?? [];
    for (const modifier of modifiers) {
      nextMasks[modifier] = (nextMasks[modifier] ?? 0) | (1 << at);
    }
    return kindsInAllGroups(nextMasks, space.slots, groups.length) / marked + addedBy(index) / room;
  });
  const best = pieces[costs.indexOf(Math.min(...costs))];
  return best === undefined
    ? undefined
    : compositionOf(groups.with(at, groupOf(space, [...(groups[at]?.pieces ?? []), best])), space.slots);
}

function repaired(search: Search, composition: Composition, triple: number): Composition | undefined {
  const modifiers = search.space.triples[triple] ?? [];
  let next: Composition | undefined = composition;
  for (const [at, { matches }] of composition.groups.entries()) {
    if (modifiers.every((modifier) => matches[modifier] !== true)) {
      next = widened(search, next, at, triple);
    }
    if (next === undefined) {
      return undefined;
    }
  }
  return next;
}

/** The same text when it holds the triple, or else a repaired one at the goal share. */
function extended(search: Search, current: Composition, triple: number): Composition | undefined {
  if (isInAllGroups(current.masks, search.space.triples[triple] ?? [], current.groups.length)) {
    return current;
  }
  const next = repaired(search, current, triple);
  return next !== undefined && hasShare(next, search.goal) ? next : undefined;
}

function rebuilt({ space, goal, random }: Search, triples: readonly number[]): Composition | undefined {
  const candidates = candidateGroups(space, triples, random, CANDIDATES);
  const next = compose(candidates, space.slots, { room: goal.room, isEnough: (composition) => hasShare(composition, goal) });
  return next !== undefined && hasShare(next, goal) ? next : undefined;
}

/** Takes the triples in order and keeps each one that a text can hold at the goal share. */
function onePass(search: Search, order: readonly number[]): Composition | undefined {
  const kept: number[] = [];
  let current: Composition | undefined;
  let failedRebuilds = 0;
  const maxFailedRebuilds = Math.min(MAX_FAILED_REBUILDS, MAX_REBUILT_TRIPLES / order.length);
  for (const triple of order) {
    let next = current && extended(search, current, triple);
    if (next === undefined && failedRebuilds < maxFailedRebuilds) {
      next = rebuilt(search, [...kept, triple]);
      failedRebuilds += next === undefined ? 1 : 0;
    }
    if (next === undefined) {
      continue;
    }

    current = next;
    kept.push(triple);
  }
  return current;
}

/**
 * Spends the characters that are left on fewer wrong marks. Each triple of the text stays in it. A new group can remove kinds
 * that are worth it by a triple outside the text, so the share is checked again.
 */
function tightened({ space, goal, random }: Search, best: Composition): Composition {
  const { groups, masks } = best;
  const held = space.triples.keys().filter((triple) => isInAllGroups(masks, space.triples[triple] ?? [], groups.length)).toArray();
  const next = compose(candidateGroups(space, held, random, TIGHTENING_CANDIDATES), space.slots, { room: goal.room, start: groups });
  return next !== undefined && hasShare(next, goal) ? next : best;
}

/** Holds triples by price, highest first, at the goal share. Several orders run, and the highest total price wins. */
export function goodGroups(space: SearchSpace, goal: GoodSearchGoal): Composition | undefined {
  const search: Search = { space, goal, random: seededRandom(SEED) };
  let best: Composition | undefined;
  let bestTotal = 0;
  for (let pass = 0; pass < PASSES; pass++) {
    const ranks = goal.prices.map((price) => price * (pass === 0 ? 1 : 1 + ORDER_SPREAD * (search.random() - 0.5)));
    const order = ranks.map((_, index) => index).toSorted((a, b) => (ranks[b] ?? 0) - (ranks[a] ?? 0) || a - b);
    const found = onePass(search, order);
    if (found === undefined) {
      continue;
    }
    let total = 0;
    for (const [index, price] of goal.prices.entries()) {
      total += isInAllGroups(found.masks, space.triples[index] ?? [], found.groups.length) ? price : 0;
    }
    if (best !== undefined && total <= bestTotal) {
      continue;
    }
    best = found;
    bestTotal = total;
  }
  return best && tightened(search, best);
}
