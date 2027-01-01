import { describe, expect, it } from 'vitest';

import {
  apartText,
  chanceText,
  CRAFT_INTRODUCTION,
  CRAFT_LIST_WORDS,
  CRAFT_SWITCH_LABEL,
  craftLabels,
  EVERY_BUILD,
  magicSearchLabel,
  noCompletionText,
  noPricesText,
  roughChanceReason,
  SEARCH_WORD,
  SINGLE_ALONE,
  stillPricedText,
} from './craft-copy';
import { CALCULATING, craftStatement, type CraftSituation } from './craft-statement';
import { experience } from './craft-test-support';

const printed = (share: number, atMost: number): string => {
  const { bound, figure } = chanceText({ share, withoutRough: share, atMost });
  return bound === undefined ? figure : `${bound} ${figure}`;
};

describe('the chance text (E07-REQ-08, INV-25)', () => {
  it.each([
    ['no chance', 0, 0, '0%'],
    ['no hit, and less than half a percent open', 0, 0.004, '0%'],
    ['a small chance', 0.004, 0.004, '< 1%'],
    ['a half percent', 0.005, 0.005, '1%'],
    ['a whole percent', 0.5, 0.5, '50%'],
    ['a gap that the printed percent does not show', 0.501, 0.504, '50%'],
    ['almost each jewel', 0.996, 0.996, '99%'],
    ['each jewel', 1, 1, '100%'],
    ['each jewel, with a rounding error', 1 - 1e-12, 1, '100%'],
    ['almost each jewel, and a gap under the cap', 0.992, 0.999, '99%'],
    ['no hit so far', 0, 0.2, 'none yet'],
    ['a small chance that can rise', 0.004, 0.2, 'above 0%'],
    ['a chance that prints 1% and is under it', 0.007, 0.2, 'above 0%'],
    ['a minimum that rounds down', 0.318, 0.6, 'at least 31%'],
    ['a minimum with a rounding error', 0.29 - 1e-15, 0.6, 'at least 29%'],
    ['almost each jewel, without rounding up', 0.9997, 0.9997, '99%'],
    ['a minimum just under a whole percent', 0.3097, 0.6, 'at least 30%'],
    ['a rise that shows only when it rounds up', 0.314, 0.316, 'at least 31%'],
    ['a minimum that can reach each jewel', 0.995, 1, 'at least 99%'],
  ])('prints %s', (_name, share, atMost, text) => {
    expect(printed(share, atMost)).toBe(text);
  });

  it('marks only a chance without a known hit as nothing', () => {
    const chances = [[0, 0], [0, 1], [0.001, 1]] as const;
    expect(chances.map(([share, atMost]) => chanceText({ share, withoutRough: share, atMost }).isNothing)).toEqual([true, true, false]);
  });

  it.each([
    [{ share: 0.29, withoutRough: 0.21, atMost: 0.29 }, '21%'],
    [{ share: 0.06, withoutRough: 0, atMost: 0.06 }, '0%'],
    [{ share: 0.02, withoutRough: 0.001, atMost: 0.02 }, '< 1%'],
    [{ share: 0.318, withoutRough: 0.25, atMost: 0.9 }, 'at least 25%'],
    [{ share: 0.318, withoutRough: 0.001, atMost: 0.9 }, 'above 0%'],
    [{ share: 0.318, withoutRough: 0, atMost: 0.9 }, '0%'],
  ])('gives the figure of %o without the rough prices', (chance, figure) => {
    expect(roughChanceReason(chance)).toBe(`old or thin prices raise this chance. Without them it is ${figure}`);
  });

  it.each([
    ['no rough price', 0.29, 0.29, 0.29],
    ['the same percent', 0.292, 0.288, 0.292],
    ['the same minimum', 0.318, 0.312, 0.9],
    ['no chance', 0, 0, 0.9],
  ])('gives no reason with %s', (_name, share, withoutRough, atMost) => {
    expect(roughChanceReason({ share, withoutRough, atMost })).toBeUndefined();
  });
});

const SITUATION: CraftSituation = {
  counts: { active: 3, priced: 1, notYetSearched: 2 },
  league: '<league>',
  chosenCount: 0,
  list: 'pairs',
  isUnavailable: false,
  board: { ranked: { singles: [], pairs: [], canHaveChoice: false }, unfinished: [], holdsChosen: false },
};
const POSSIBLE: CraftSituation['board'] = { ranked: { singles: [], pairs: [], canHaveChoice: true }, unfinished: [], holdsChosen: true };
const kindOf = (over: Partial<CraftSituation>): string | undefined => craftStatement({ ...SITUATION, ...over })?.kind;
const NO_PRICE = { active: 3, priced: 0, notYetSearched: 3 };

describe('the order of the states (E07-REQ-09)', () => {
  it.each([
    ['league-reset', { counts: NO_PRICE, chosenCount: 5, isUnavailable: true }],
    ['past-triples', { chosenCount: 4, list: 'singles', isUnavailable: true }],
    ['past-pairs', { chosenCount: 3, list: 'singles', isUnavailable: true }],
    ['chances-unavailable', { chosenCount: 2, list: 'singles', isUnavailable: true }],
    ['no-magic-jewel', { chosenCount: 2 }],
    ['no-magic-jewel', { chosenCount: 2, list: 'singles' }],
    ['past-single', { chosenCount: 2, list: 'singles', board: POSSIBLE }],
    [undefined, { chosenCount: 2, board: POSSIBLE }],
    [undefined, { chosenCount: 2, list: 'singles', board: undefined }],
    [undefined, { chosenCount: 2, board: undefined }],
    [undefined, { chosenCount: 1 }],
  ] as const)('gives %s', (kind, over) => {
    expect(kindOf(over)).toBe(kind);
  });
});

describe('the line above the ranked list', () => {
  const ruby = { jewelType: 'Ruby', active: 8, priced: 3 } as const;
  const emerald = { ...ruby, jewelType: 'Emerald' } as const;
  const sapphire = { jewelType: 'Sapphire', active: 8, priced: 0 } as const;

  it.each([
    [[ruby], 'Ruby is still being priced. It stands below this list.'],
    [[ruby, emerald], 'Ruby and Emerald are still being priced. They stand below this list.'],
    [[sapphire], 'Sapphire has no prices yet. It stands below this list.'],
    [[ruby, sapphire], 'Ruby is still being priced. Sapphire has no prices yet. They stand below this list.'],
    [[{ ...emerald, priced: 0 }, sapphire], 'Emerald and Sapphire have no prices yet. They stand below this list.'],
  ])('names the types that stand apart (%#)', (sections, text) => {
    expect(apartText(sections)).toBe(text);
  });
});

const generic = (text: string): string => text.replace('7', 'N').replace('8', 'M').replace('Ruby', '<Type>').replace('1.00', 'N.NN');

it('prints the words of EXPERIENCE.md', () => {
  const states: readonly Partial<CraftSituation>[] = [
    { counts: NO_PRICE },
    { chosenCount: 5 },
    { chosenCount: 4 },
    { chosenCount: 3 },
    { chosenCount: 2, list: 'singles', board: POSSIBLE },
    { isUnavailable: true },
    { chosenCount: 2 },
  ];
  const labels = craftLabels('pairs', 1);
  const counts = { jewelType: 'Ruby', active: 8, priced: 7 } as const;
  const words = [
    ...states.map((over) => craftStatement({ ...SITUATION, ...over })?.text),
    CALCULATING.text,
    CRAFT_INTRODUCTION,
    EVERY_BUILD,
    SINGLE_ALONE,
    CRAFT_SWITCH_LABEL,
    ...Object.values(CRAFT_LIST_WORDS),
    ...labels.slice(1, 3),
    labels[3]?.replace('1.00', 'N.NN'),
    ...labels.slice(5),
    craftLabels('singles', 1)[5],
    generic(stillPricedText(counts)),
    generic(stillPricedText(counts, 1)),
    apartText([counts, { ...counts, jewelType: 'Sapphire' }]),
    apartText([counts, { ...counts, jewelType: 'Sapphire', priced: 0 }]),
    `rough · ${String(roughChanceReason({ share: 0.5, withoutRough: 0.4, atMost: 0.5 })).replace('40%', '<chance>')}`,
    noPricesText('Ruby').replace('Ruby', '<Type>'),
    noCompletionText('pairs', { openCompletions: 0 }),
    noCompletionText('singles', { openCompletions: 0 }),
    noCompletionText('pairs', { openCompletions: 1 }),
    noCompletionText('singles', { openCompletions: 1 }),
    magicSearchLabel('<Type>', '<modifiers>'),
    `${SEARCH_WORD} ↗`,
  ];
  for (const word of words) {
    expect(experience).toContain(`\`${String(word)}\``);
  }
  expect(labels[4]).toBe('10.00 div or more');
  expect(noCompletionText('singles', { openCompletions: 1 })).toBe(noCompletionText('pairs', { openCompletions: 1 }));
});
