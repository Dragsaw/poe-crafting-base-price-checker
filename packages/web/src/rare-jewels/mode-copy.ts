import type { RareJewelSplit } from '@poe/contracts';
import type { RareJewelCounts, RareJewelSynergyAnchor } from '@poe/core';

import type { LegendItem } from '../list/FooterLegend';
import { shareText } from '../list/format';
import { MISSING_FIGURE } from '../list/row/ExpectedValueCell';
import { formatDivine, formatThreshold } from '../shared/money';
import { DENOMINATION, DIV_UNIT } from '../shared/product';
import { glyphs } from '../theme/tokens';

// EXPERIENCE.md, *Rare Jewels mode*, *Strings*. The headings and column labels wait for UX (deferred-work.md).

export const ANY = 'any';
export const ARCHETYPE = 'Archetype';
export const MODIFIERS = 'Modifiers';
export const CLEAR_CHOICES = 'clear choices';
export const FIND = 'Find';
export const NO_MODIFIER_FOUND = 'No modifier has these words.';
export const JEWEL_TYPE = 'Jewel Type';
export const ALL_TYPES = 'All';

export const SINGLES_HEADING = 'Single modifiers';
export const PAIRS_HEADING = 'Pairs';

export const LEADERBOARD_LABELS = {
  rank: '#',
  type: JEWEL_TYPE,
  modifiers: MODIFIERS,
  split: '',
  archetypes: 'Archetypes',
  price: `Price (${DENOMINATION})`,
  link: '',
} as const;

/** The two words of a slot split, apart so that a cell can print them on two lines. */
export const SPLIT_WORDS: Readonly<Record<RareJewelSplit, readonly [string, string]>> = {
  '2P+1S': ['2 prefixes,', '1 suffix'],
  '1P+2S': ['1 prefix,', '2 suffixes'],
};

export function withoutPriceCopy(count: number, isOpen: boolean): string {
  return `${isOpen ? glyphs.close : glyphs.open} ${String(count)} without a price`;
}

/** State 58, for an anchor whose figure is absent. */
export function absentFigure({ pricedCount }: Pick<RareJewelSynergyAnchor, 'pricedCount'>): string {
  return `${MISSING_FIGURE} ${pricedCount === 0 ? 'no price yet' : 'none qualify'}`;
}

function figure(word: string, value: number | undefined, anchor: RareJewelSynergyAnchor): string {
  return value === undefined ? absentFigure(anchor) : `${word} ${formatDivine(value)} ${DIV_UNIT}`;
}

export const medianText = (anchor: RareJewelSynergyAnchor): string => figure('median', anchor.medianDivine, anchor);

/** The hover words of the mark beside a median. */
export const ROUGH_MEDIAN_REASON = 'rests on an unreliable price';

export const bestText = (anchor: RareJewelSynergyAnchor): string => figure('best', anchor.maxDivine, anchor);

/** Never 100% while one triple fails, however many pass. */
export function hitRateText(anchor: RareJewelSynergyAnchor): string {
  const { hitRate, pricedCount, qualifyingCount } = anchor;
  if (hitRate === undefined) {
    return absentFigure(anchor);
  }
  const share = shareText(Math.min(hitRate, qualifyingCount < pricedCount ? 0.99 : 1), 1);
  return `${String(qualifyingCount)} of ${String(pricedCount)} qualify (${share})`;
}

export const SCARCE_CONTROL = 'Show sets with one unlisted triple';
export const JACKPOT_STATEMENT = 'Inferred from the prices of three-modifier jewels. No jewel with all four was priced.';
export const SCARCE_WARNING = 'score leaves out the unlisted triple · can be much too high';
export const NO_LIFT = 'no lift: one triple has no listing';

export const scoreText = (score: number): string => `score ${formatDivine(score)} ${DIV_UNIT}`;

/** A ratio prints as each figure of the page does, so a tiny one reads `< 0.01`. */
export const coherenceText = (ratio: number): string => `coherence ${formatDivine(ratio)}`;

export const inferredText = (coverage: number): string => `inferred ${String(coverage)}/4`;

/** The hover words of the mark beside a Jackpot Score. */
export const roughPricesReason = (rough: number, coverage: number): string => `${String(rough)} of ${String(coverage)} prices are old or thin`;

export const liftText = (lift: number, isLow: boolean): string => `lift ${formatDivine(lift)}${isLow ? ' · worth less with this modifier' : ''}`;

/** State 64. */
export const chosenModifiersText = (count: number): string => `Shows the sets that hold all ${String(count)} chosen modifiers. A set has four.`;

export interface ModeStatement {
  readonly kind: 'league-reset' | 'past-pairs' | 'past-triples' | 'no-complete-set' | 'no-match' | 'first-pass';
  readonly text: string;
}

interface ViewState {
  readonly hasRow: boolean;
  readonly threshold: number;
  /** Synergy with more modifiers chosen than a pair holds. */
  readonly isPastPairs: boolean;
  /** How many modifiers are chosen past what a triple holds, in a view of triples. */
  readonly pastTriples: number;
  /** Jackpots during the first pass, when no set makes a row even without a filter. */
  readonly isWithoutSets: boolean;
}

/** States 53, 62, 61, 63, 55 and 54, in that order. `counts` ignores the filters, so a narrow filter never gives state 53. */
export function modeStatement(counts: RareJewelCounts, league: string, view: ViewState): ModeStatement | undefined {
  if (counts.priced === 0) {
    return { kind: 'league-reset', text: `No triple has a price from ${league} yet.` };
  }
  if (view.pastTriples > 0) {
    const rest = view.pastTriples === 1 ? 'For four, see Jackpots.' : 'None can have all of these.';
    return { kind: 'past-triples', text: `The Leaderboard and Synergy hold jewels with three modifiers. ${rest}` };
  }
  if (view.isPastPairs) {
    return { kind: 'past-pairs', text: 'Synergy compares one or two modifiers. For three, see the Leaderboard.' };
  }
  const firstPass = `${String(counts.priced)} of ${String(counts.active)} triples have a price from ${league} so far.`;
  if (view.isWithoutSets) {
    return { kind: 'no-complete-set', text: `${firstPass} No set has four usable prices yet.` };
  }
  if (!view.hasRow) {
    return { kind: 'no-match', text: `Nothing matches these filters at ${formatThreshold(view.threshold)} ${DIV_UNIT}.` };
  }
  return counts.notYetSearched > 0 ? { kind: 'first-pass', text: firstPass } : undefined;
}

/** The footer of this mode: no item about crafting bases. */
export const RARE_JEWELS_LEGEND: readonly LegendItem[] = [
  { kind: 'text', meaning: 'no mark = current price' },
  { kind: 'verdict', verdict: 'rough', meaning: 'unreliable price' },
  { kind: 'verdict', verdict: 'pending', meaning: 'no price yet' },
  { kind: 'verdict', verdict: 'broken', meaning: 'can no longer be priced' },
  { kind: 'text', meaning: 'Prices are live asking prices, not sales.' },
];
