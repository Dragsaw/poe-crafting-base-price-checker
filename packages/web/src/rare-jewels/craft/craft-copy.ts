import type { RareJewelType } from '@poe/contracts';
import { JACKPOT_LIMIT_DIVINE, type CraftBoardRow, type CraftBoardSection, type CraftChance } from '@poe/core';

import { JEWEL_TYPE } from '../mode-copy';
import { limitFigure } from '../stash-search/stash-search-copy';

// EXPERIENCE.md, *Rare Jewels mode*, *Strings* and *Craft tab*.

/** Which magic jewels the tab lists. */
export type CraftList = 'singles' | 'pairs';

export const CRAFT_SWITCH_LABEL = 'Magic jewels with';

export const CRAFT_LIST_WORDS: Readonly<Record<CraftList, string>> = { singles: 'Single modifiers', pairs: 'Pairs' };

export const CRAFT_INTRODUCTION =
  'Buy a magic jewel with these modifiers, then craft it to four modifiers. A chance is how often the finished jewel holds a set of three modifiers at this price or more. It assumes that every modifier is equally likely. Prices are asking prices, not sales.';
export const EVERY_BUILD = 'The chosen builds pick the magic jewels. A chance still counts hits of every build, because you can sell them all.';

const orMore = (limit: number): string => `${limitFigure(limit)} or more`;

/** The headings in the order of the columns. `threshold` is that of the list on screen. */
export function craftLabels(list: CraftList, threshold: number): readonly string[] {
  return [
    '#',
    JEWEL_TYPE,
    'Buy with',
    orMore(threshold),
    orMore(JACKPOT_LIMIT_DIVINE),
    list === 'pairs' ? 'Best third modifiers (div)' : 'Best pairs to add (div)',
    'Magic jewels',
  ];
}

/** A chance as the page prints it. */
export interface ChanceText {
  /** Stands before the figure, in a quieter tone. */
  readonly bound?: 'at least' | 'above';
  readonly figure: string;
  /** No hit is known. */
  readonly isNothing: boolean;
}

/** Above the rounding errors of the sums in `core`. */
const TOLERANCE = 1e-9;

const roundedDown = (share: number): number => Math.floor((share + TOLERANCE) * 100);

/** The nearest whole percent. 100 is for a certain hit alone. */
function printedPercent(share: number): number {
  return share >= 1 - TOLERANCE ? 100 : Math.min(Math.round((share + TOLERANCE) * 100), 99);
}

/** INV-25: a chance that the missing prices can raise by a printed percent reads as a minimum. */
export function chanceText({ share, atMost }: CraftChance): ChanceText {
  const percent = printedPercent(share);
  const isNothing = share === 0;
  if (printedPercent(atMost) > percent) {
    if (isNothing) {
      return { figure: 'none yet', isNothing };
    }
    const least = roundedDown(share);
    return { bound: least === 0 ? 'above' : 'at least', figure: `${String(least)}%`, isNothing };
  }
  return { figure: percent === 0 && !isNothing ? '< 1%' : `${String(percent)}%`, isNothing };
}

/** State 73. */
export const stillPricedText = ({ jewelType, active, priced }: Pick<CraftBoardSection, 'jewelType' | 'active' | 'priced'>): string =>
  `${String(priced)} of ${String(active)} ${jewelType} triples have a price so far. These chances can still rise.`;

/** State 74. */
export const noPricesText = (jewelType: RareJewelType): string => `${jewelType} has no prices yet.`;

/** In place of the best third modifiers of a row that has none. */
export function noCompletionText(list: CraftList, { openCompletions }: Pick<CraftBoardRow, 'openCompletions'>): string {
  if (openCompletions > 0) {
    return 'None known yet. Some prices are missing.';
  }
  return list === 'pairs' ? 'No single modifier is enough. It takes two more.' : 'No two modifiers are enough. It takes three more.';
}

export const SEARCH_WORD = 'Search';

/** The accessibility label of `Search ↗`. */
export const magicSearchLabel = (jewelType: string, modifiers: string): string => `Open the trade search for magic ${jewelType} jewels with ${modifiers}`;
