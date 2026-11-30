import { JOINER, plural } from '../shared/text';
import { glyphs } from '../theme/tokens';

// `web` computes no ranking term (AD-4): every helper here turns a held value into text.

/** An uncostable Craft Cost (EXPERIENCE.md *Price trust*, state 35). A missing figure is never `0`. */
export const NO_FIGURE_YET = 'no figure yet';

const DEFENCE_WORDS: Readonly<Record<string, string>> = { str: 'Str', dex: 'Dex', int: 'Int' };

/** Only the label changes; the stored `className` stays the identity (AD-5). EXPERIENCE.md *Item Class labels*. */
export function unitLabel(className: string): string {
  const words = className.split('_');
  let cut = words.length;
  while (cut > 1 && DEFENCE_WORDS[words[cut - 1] ?? ''] !== undefined) {
    cut -= 1;
  }
  const name = words.slice(0, cut).join(' ');
  const defences = words.slice(cut).map((word) => DEFENCE_WORDS[word] ?? word);
  return defences.length === 0 ? name : `${name} (${defences.join('/')})`;
}

/** The lead words of the Raw Base row's chase slot (EXPERIENCE.md Copy Deck). */
export const SELL_AS_IS = 'Sell as is';

/** The Item Level Floor as the sell-as-is line spells it. */
export function itemLevelFloor(itemLevelMin: number): string {
  return `item level ${String(itemLevelMin)}+`;
}

/** The Raw Base row's chase slot: `Sell as is · item level 82+` (EXPERIENCE.md Copy Deck). */
export function sellAsIsLine(itemLevelMin: number): string {
  return `${SELL_AS_IS}${JOINER}${itemLevelFloor(itemLevelMin)}`;
}

// --- the expansion panel ---------------------------------------------------

/** State 20: a priced entry below the threshold, shown, never hidden (EXPERIENCE.md Copy Deck). */
export const BELOW_THRESHOLD_NOTE = 'below threshold';

/** The curation marks (EXPERIENCE.md Copy Deck). `active` prints nothing (state 8). */
export const CURATION_MARKS = { pinned: '* pinned', pruned: '† pruned' } as const;

/** The ≈ context sentence after the name of a `uniform-prior` row (EXPERIENCE.md Copy Deck, state 12). */
export const ESTIMATED_ODDS_CONTEXT = 'Some roll odds are estimated: no published weight for one mod tier. All prices below come from real listings.';

/** The context line's jewel clause, on a jewel row with a figure (FR-26). */
export const JEWEL_CONTEXT = 'No Craft Cost: jewels craft with basic orbs.';

/** The remainder affordance, closed: N counts the hidden lines without the pruned ones (state 39). */
export function moreLinesCopy(hidden: number): string {
  return `${glyphs.open} ${String(hidden)} more ${plural(hidden, 'combination', 'combinations')}`;
}

/** The remainder affordance, open (Interaction 7). */
export const FEWER_LINES_COPY = `${glyphs.close} show fewer`;

/** A counted group's affordance, its sign `+` closed and `−` open (DESIGN.md `show-more`). */
function groupCopy(count: number, isOpen: boolean, word: string): string {
  return `${isOpen ? glyphs.close : glyphs.open} ${String(count)} ${word}`;
}

/** The pruned affordance (Interaction 3). */
export function prunedCopy(count: number, isOpen: boolean): string {
  return groupCopy(count, isOpen, 'pruned');
}

/** The not-counted affordance (Interaction 3a). */
export function notCountedCopy(count: number, isOpen: boolean): string {
  return groupCopy(count, isOpen, 'not counted');
}

// --- a summand's odds (FR-8; EXPERIENCE.md Copy Deck) -----------------------

const TWO_FIGURES = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 });
const TWO_FIGURES_PLAIN = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2, useGrouping: false });
const MILLION = 1_000_000;

/** `1 in N` at two significant figures, in millions from a million up: `1 in 4,200`, `1 in 1.2M`. */
export function oddsText(probability: number): string {
  // Round before choosing the form, so 999,600 reads `1 in 1M`, not `1 in 1,000,000`.
  const rounded = Number(TWO_FIGURES_PLAIN.format(1 / probability));
  return rounded >= MILLION ? `1 in ${TWO_FIGURES.format(rounded / MILLION)}M` : `1 in ${TWO_FIGURES.format(rounded)}`;
}

/** The line's share of the payout before Craft Cost, in whole percent; a share under half a percent reads `< 1%`. */
export function shareText(contribution: number, grossPayout: number): string {
  const percent = grossPayout > 0 ? (contribution / grossPayout) * 100 : 0;
  return percent > 0 && percent < 0.5 ? '< 1%' : `${String(Math.round(percent))}%`;
}

/** The odds tooltip after its lead share (EXPERIENCE.md Copy Deck). */
export const SHARE_OF_PAYOUT = ' of the payout before Craft Cost';

/** The odds tooltip's last clause: what the line adds to the payout on one attempt. */
export function addsPerAttempt(contribution: string): string {
  return `adds ${contribution} div per attempt`;
}

/** The context line's last clause on a panel with an odds figure (EXPERIENCE.md *The expansion*). */
export const ODDS_CUE = `1 in N: odds per attempt${JOINER}hover one for its share of the payout`;
