import type { RareJewelType } from '@poe/contracts';
import { JACKPOT_LIMIT_DIVINE, type CraftBoardRow, type CraftBoardSection, type CraftChance } from '@poe/core';

import { plural } from '../../shared/text';
import { JEWEL_TYPE } from '../mode-copy';
import { allOf, limitFigure } from '../stash-search/stash-search-copy';

// EXPERIENCE.md, *Rare Jewels mode*, *Strings* and *Craft tab*.

/** Which magic jewels the tab lists. */
export type CraftList = 'singles' | 'pairs';

export const CRAFT_SWITCH_LABEL = 'Magic jewels with';

export const CRAFT_LIST_WORDS: Readonly<Record<CraftList, string>> = { singles: 'Single modifiers', pairs: 'Pairs' };

export const CRAFT_INTRODUCTION =
  'Buy a magic jewel with these modifiers and craft it to four. The percent is the chance that it then holds three modifiers at this price or more. It assumes that every modifier is equally likely, and it counts only sets of three with a known price, so the real chance can be higher. Prices are asking prices, not sales.';
export const EVERY_BUILD = 'This list shows jewels that fit the chosen Archetype. The chance also counts valuable jewels of other Archetypes, because you can sell those too.';
export const SINGLE_ALONE = 'The chance is for a jewel with this modifier alone. The search also finds jewels with a second modifier, which changes the chance.';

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
const isMinimum = ({ share, atMost }: CraftChance): boolean => printedPercent(atMost) > printedPercent(share);

function shareText(share: number, isLeast: boolean): ChanceText {
  const percent = printedPercent(share);
  const isNothing = share === 0;
  if (isLeast) {
    if (isNothing) {
      return { figure: 'none yet', isNothing };
    }
    const least = roundedDown(share);
    return { bound: least === 0 ? 'above' : 'at least', figure: `${String(least)}%`, isNothing };
  }
  return { figure: percent === 0 && !isNothing ? '< 1%' : `${String(percent)}%`, isNothing };
}

export const chanceText = (chance: CraftChance): ChanceText => shareText(chance.share, isMinimum(chance));

/** The reason of the mark beside a chance that prints another figure without its rough prices. */
export function roughChanceReason(chance: CraftChance): string | undefined {
  const [shown, without] = [chanceText(chance), shareText(chance.withoutRough, isMinimum(chance))];
  if (shown.figure === without.figure && shown.bound === without.bound) {
    return undefined;
  }
  const figure = without.isNothing ? '0%' : [without.bound, without.figure].filter((word) => word !== undefined).join(' ');
  return `old or thin prices raise this chance. Without them it is ${figure}`;
}

type SectionCounts = Pick<CraftBoardSection, 'jewelType' | 'active' | 'priced'>;

/** State 73. `emptyAt` is the limit of a list without a row. */
export function stillPricedText({ jewelType, active, priced }: SectionCounts, emptyAt?: number): string {
  const count = `${String(priced)} of ${String(active)} ${jewelType} triples have a price so far.`;
  return emptyAt === undefined ? `${count} These chances can still rise.` : `${count} No price so far reaches ${limitFigure(emptyAt)} for this choice.`;
}

function typesSentence(sections: readonly SectionCounts[], one: string, several: string): string | undefined {
  return sections.length === 0 ? undefined : `${allOf(sections.map(({ jewelType }) => jewelType))} ${plural(sections.length, one, several)}.`;
}

/** Above the ranked list: the types that stand apart from it, with at least one in `sections`. */
export function apartText(sections: readonly SectionCounts[]): string {
  return [
    typesSentence(sections.filter(({ priced }) => priced > 0), 'is still being priced', 'are still being priced'),
    typesSentence(sections.filter(({ priced }) => priced === 0), 'has no prices yet', 'have no prices yet'),
    plural(sections.length, 'It stands below this list.', 'They stand below this list.'),
  ]
    .filter((sentence) => sentence !== undefined)
    .join(' ');
}

/** State 74. */
export const noPricesText = (jewelType: RareJewelType): string => `${jewelType} has no prices yet.`;

/** In place of the best third modifiers of a row that has none. */
export function noCompletionText(list: CraftList, { openCompletions }: Pick<CraftBoardRow, 'openCompletions'>): string {
  if (openCompletions > 0) {
    return 'None known yet. Some prices are missing.';
  }
  return list === 'pairs' ? 'No known third modifier reaches this price. It takes two more.' : 'No known pair reaches this price. It takes three more.';
}

export const SEARCH_WORD = 'Search';

/** The accessibility label of `Search ↗`. */
export const magicSearchLabel = (jewelType: string, modifiers: string): string => `Open the trade search for magic ${jewelType} jewels with ${modifiers}`;
