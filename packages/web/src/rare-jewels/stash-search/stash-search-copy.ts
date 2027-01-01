import type { RareJewelType } from '@poe/contracts';
import type { StashSearch, WorthTriple } from '@poe/core';

import { formatDivine, formatThreshold } from '../../shared/money';
import { DIV_UNIT } from '../../shared/product';
import { plural } from '../../shared/text';

// EXPERIENCE.md, *Rare Jewels mode*, *Strings of the stash search*.

export type SearchName = 'jackpot' | 'good';

export const SEARCH_WORDS: Readonly<Record<SearchName, string>> = { jackpot: 'Jackpot', good: 'Good' };

export const STRIP_TITLE = 'Copy a stash search';
export const STRIP_HINT = 'Click a button, then paste into the search box of a stash tab that holds only jewels.';
export const COVERAGE_HINT = 'Point at a button to see what its search finds.';
export const COPIED = 'Copied';
export const PREPARING_WORD = 'Preparing…';
export const COPY_REFUSED = 'Copy failed. Select the text and copy it.';
export const SEARCHES_UNAVAILABLE = 'Stash searches are not available. Reload the page to try again.';
export const NAMES_CREDIT = 'Affix names from poe.re.';
const STAYS_DARK = 'A jewel that stays dark can still be valuable.';

const sentences = (parts: readonly (string | undefined)[]): string => parts.filter((part) => part !== undefined).join(' ');

type ReadySearch = Extract<StashSearch, { state: 'ready' }>;

/** The figure of a limit, as the threshold control prints it. */
export const limitFigure = (limit: number): string => `${formatThreshold(limit)} ${DIV_UNIT}`;

const priceText = (limit: number): string => `a price of ${limitFigure(limit)} or more`;

const bestPrice = (triples: readonly WorthTriple[]): string => `${formatDivine(triples[0]?.priceDivine ?? 0)} ${DIV_UNIT}`;

function foundText({ found, leftOut }: ReadySearch, limit: number): string {
  if (leftOut.length > 0) {
    return `finds ${String(found.length)} of ${String(found.length + leftOut.length)} triples with ${priceText(limit)}. The highest price it misses is ${bestPrice(leftOut)}.`;
  }
  return found.length === 1 ? `finds the one triple with ${priceText(limit)}.` : `finds all ${String(found.length)} triples with ${priceText(limit)}.`;
}

function accuracyText({ markedKinds, worthKinds }: ReadySearch): string | undefined {
  if (worthKinds === 0) {
    return undefined;
  }
  const oneIn = Math.round(markedKinds / worthKinds);
  return oneIn <= 1
    ? 'Most of the possible jewels that light up have such a price, but check each one.'
    : `About 1 in ${String(oneIn)} of the possible jewels that light up has such a price, so check each one.`;
}

const unpricedText = (count: number): string | undefined => (count === 0 ? undefined : `${String(count)} more ${plural(count, 'has', 'have')} no price yet.`);

export interface Coverage {
  readonly jewelType: RareJewelType;
  readonly name: SearchName;
  readonly search: ReadySearch;
  /** In Divine. */
  readonly limit: number;
  readonly unpricedCount: number;
}

export function coverageText({ jewelType, name, search, limit, unpricedCount }: Coverage): string {
  return sentences([
    `${jewelType} ${SEARCH_WORDS[name]}: ${foundText(search, limit)}`,
    unpricedText(unpricedCount),
    accuracyText(search),
    name === 'good' ? STAYS_DARK : undefined,
  ]);
}

/** `Ruby`, `Ruby or Sapphire`, `Ruby, Emerald or Sapphire`. */
function anyOf(jewelTypes: readonly RareJewelType[]): string {
  const last = jewelTypes.at(-1) ?? '';
  return jewelTypes.length < 2 ? last : `${jewelTypes.slice(0, -1).join(', ')} or ${last}`;
}

export const noPriceText = (jewelTypes: readonly RareJewelType[]): string => `No ${anyOf(jewelTypes)} prices yet.`;

/** INV-24: with few prices, nothing at the limit says little, so the line gives the triples without a price too. */
export const noneAtLimitText = (jewelType: RareJewelType, limit: number, unpricedCount: number): string =>
  sentences([`No ${jewelType} triple has ${priceText(limit)}.`, unpricedText(unpricedCount)]);

export const noAccurateText = (jewelType: RareJewelType, name: SearchName): string => `${jewelType} ${SEARCH_WORDS[name]}: no search text works for these prices.`;

/** INV-24: a Jackpot that leaves a triple out says so on screen, not only on hover. */
export function jackpotGapText(jewelType: RareJewelType, leftOut: readonly WorthTriple[]): string {
  const start = `${jewelType} ${SEARCH_WORDS.jackpot} misses`;
  return leftOut.length === 1 ? `${start} 1 triple, with a price of ${bestPrice(leftOut)}.` : `${start} ${String(leftOut.length)} triples. The highest price among them is ${bestPrice(leftOut)}.`;
}

/** The accessibility label of a button. */
export const copyLabel = (jewelType: RareJewelType, name: SearchName): string =>
  name === 'jackpot' ? `Copy the jackpot search for ${jewelType}` : `Copy the search for good ${jewelType} jewels`;
