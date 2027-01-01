import type { CraftBoard, RareJewelCounts } from '@poe/core';

import { leagueReset, pastTriples, type ModeStatement } from '../mode-copy';
import type { CraftList } from './craft-copy';

/** What decides whether the tab can show a list at all. */
export interface CraftSituation {
  readonly counts: RareJewelCounts;
  readonly league: string;
  /** How many modifiers the filter holds. */
  readonly chosenCount: number;
  readonly list: CraftList;
  readonly isUnavailable: boolean;
  /** Absent until the first chances arrive. */
  readonly board: CraftBoard | undefined;
}

const MAGIC_JEWEL_HOLDS = 'A magic jewel holds at most two modifiers.';

const when = (isShown: boolean, kind: ModeStatement['kind'], text: string): ModeStatement | undefined => (isShown ? { kind, text } : undefined);

/** State 71. */
export const CALCULATING: ModeStatement = { kind: 'calculating', text: 'Calculating the chances…' };

/** States 53, 62, 61, 72, 75 and 76, in that order: each one shows alone, in place of the list. */
export function craftStatement({ counts, league, chosenCount, list, isUnavailable, board }: CraftSituation): ModeStatement | undefined {
  return (
    leagueReset(counts, league) ??
    pastTriples(chosenCount, MAGIC_JEWEL_HOLDS) ??
    when(chosenCount === 3, 'past-pairs', `${MAGIC_JEWEL_HOLDS} For three, see the Leaderboard.`) ??
    when(isUnavailable, 'chances-unavailable', 'The chances are not available. Reload the page to try again.') ??
    when(
      chosenCount === 2 && board?.holdsChosen === false,
      'no-magic-jewel',
      'No magic jewel can hold both of these modifiers. It has one prefix and one suffix, and some modifiers exclude each other.',
    ) ??
    // Only after the refusal above could show, so that `Pairs` never leads to it.
    when(chosenCount === 2 && list === 'singles' && board !== undefined, 'past-single', 'This list shows one modifier at a time. For both modifiers, choose Pairs.')
  );
}
