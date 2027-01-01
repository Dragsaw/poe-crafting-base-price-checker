import type { Slot } from '../../probability.ts';
import type { CandidateGroup } from './candidate-groups.ts';
import { kindsInAllGroups } from './kind-count.ts';
import type { GroupMasks } from './kind-count.ts';

/** The limits that the in-game test proved (AD-53). */
const MAX_GROUPS = 10;
export const MAX_CHARACTERS = 250;

/** A group that removes a smaller share of the marked kinds is not worth its characters. */
const MIN_REMOVED_SHARE = 0.01;

export interface Composition {
  readonly groups: readonly CandidateGroup[];
  readonly masks: GroupMasks;
  /** At least the true number of marked kinds, because the count ignores excluded pairs. */
  readonly marked: number;
}

export function compositionOf(groups: readonly CandidateGroup[], slots: readonly Slot[]): Composition {
  const masks = slots.map(() => 0);
  for (const [bit, { matches }] of groups.entries()) {
    for (let modifier = 0; modifier < masks.length; modifier++) {
      masks[modifier] = (masks[modifier] ?? 0) | (matches[modifier] === true ? 1 << bit : 0);
    }
  }
  return { groups, masks, marked: kindsInAllGroups(masks, slots, groups.length) };
}

export function charactersOf(groups: readonly CandidateGroup[]): number {
  let characters = 0;
  for (const group of groups) {
    characters += group.characters;
  }
  return characters;
}

/** A candidate with the kinds that it removed when it was last counted. */
interface Option {
  readonly group: CandidateGroup;
  removed: number;
}

const scoreOf = ({ group, removed }: Option): number => removed / group.characters;

/** The option with the best score. Its old count is a bound, because a later group never removes more kinds than before. */
function bestNextGroup({ groups, masks, marked }: Composition, options: readonly Option[], slots: readonly Slot[], room: number): CandidateGroup | undefined {
  // The first group always counts, also when it removes nothing: a text needs a group.
  const least = groups.length === 0 ? 0 : Math.max(marked * MIN_REMOVED_SHARE, Number.MIN_VALUE);
  const byScore = options
    .filter(({ group, removed }) => group.characters <= room && removed >= least)
    .toSorted((left, right) => scoreOf(right) - scoreOf(left));
  let best: Option | undefined;
  let bestScore = -1;
  for (const option of byScore) {
    if (scoreOf(option) <= bestScore) {
      break;
    }
    option.removed = kindsInAllGroups(masks, slots, groups.length, option.group.matches);
    if (option.removed < least || scoreOf(option) <= bestScore) {
      continue;
    }
    best = option;
    bestScore = scoreOf(option);
  }
  return best?.group;
}

interface ComposeGoal {
  readonly room: number;
  /** Stops the text early. Without it, groups come until none helps. */
  readonly isEnough?: (composition: Composition) => boolean;
  /** The groups that the text already has. */
  readonly start?: readonly CandidateGroup[];
}

/** Adds the group that removes the most kinds for each character, again and again. */
export function compose(
  candidates: readonly CandidateGroup[],
  slots: readonly Slot[],
  { room, isEnough, start = [] }: ComposeGoal,
): Composition | undefined {
  let composition = compositionOf(start, slots);
  const options = candidates.map((group): Option => ({ group, removed: composition.marked }));
  while (composition.groups.length < MAX_GROUPS) {
    const next = bestNextGroup(composition, options, slots, room - charactersOf(composition.groups));
    if (next === undefined) {
      break;
    }
    composition = compositionOf([...composition.groups, next], slots);
    if (isEnough?.(composition) === true) {
      break;
    }
  }
  return composition.groups.length === 0 ? undefined : composition;
}
