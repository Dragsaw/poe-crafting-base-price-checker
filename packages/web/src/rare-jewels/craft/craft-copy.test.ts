import { describe, expect, it } from 'vitest';

import {
  chanceText,
  CRAFT_INTRODUCTION,
  CRAFT_LIST_WORDS,
  CRAFT_SWITCH_LABEL,
  craftLabels,
  EVERY_BUILD,
  magicSearchLabel,
  noCompletionText,
  noPricesText,
  SEARCH_WORD,
  stillPricedText,
} from './craft-copy';
import { CALCULATING, craftStatement, type CraftSituation } from './craft-statement';
import { experience } from './craft-test-support';

const printed = (share: number, atMost: number): string => {
  const { bound, figure } = chanceText({ share, atMost });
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
    expect([{ share: 0, atMost: 0 }, { share: 0, atMost: 1 }, { share: 0.001, atMost: 1 }].map((chance) => chanceText(chance).isNothing)).toEqual([true, true, false]);
  });
});

const SITUATION: CraftSituation = {
  counts: { active: 3, priced: 1, notYetSearched: 2 },
  league: '<league>',
  chosenCount: 0,
  list: 'pairs',
  isUnavailable: false,
  board: { ranked: { singles: [], pairs: [] }, unfinished: [], holdsChosen: false },
};
const kindOf = (over: Partial<CraftSituation>): string | undefined => craftStatement({ ...SITUATION, ...over })?.kind;
const NO_PRICE = { active: 3, priced: 0, notYetSearched: 3 };

describe('the order of the states (E07-REQ-09)', () => {
  it.each([
    ['league-reset', { counts: NO_PRICE, chosenCount: 5, isUnavailable: true }],
    ['past-triples', { chosenCount: 4, list: 'singles', isUnavailable: true }],
    ['past-pairs', { chosenCount: 3, list: 'singles', isUnavailable: true }],
    ['past-single', { chosenCount: 2, list: 'singles', isUnavailable: true }],
    ['chances-unavailable', { chosenCount: 2, isUnavailable: true }],
    ['no-magic-jewel', { chosenCount: 2 }],
    [undefined, { chosenCount: 2, board: undefined }],
    [undefined, { chosenCount: 1 }],
  ] as const)('gives %s', (kind, over) => {
    expect(kindOf(over)).toBe(kind);
  });
});

it('prints the words of EXPERIENCE.md', () => {
  const states: readonly Partial<CraftSituation>[] = [
    { counts: NO_PRICE },
    { chosenCount: 5 },
    { chosenCount: 4 },
    { chosenCount: 3 },
    { chosenCount: 2, list: 'singles' },
    { isUnavailable: true },
    { chosenCount: 2 },
  ];
  const labels = craftLabels('pairs', 1);
  const words = [
    ...states.map((over) => craftStatement({ ...SITUATION, ...over })?.text),
    CALCULATING.text,
    CRAFT_INTRODUCTION,
    EVERY_BUILD,
    CRAFT_SWITCH_LABEL,
    ...Object.values(CRAFT_LIST_WORDS),
    ...labels.slice(1, 3),
    labels[3]?.replace('1.00', 'N.NN'),
    ...labels.slice(5),
    craftLabels('singles', 1)[5],
    stillPricedText({ jewelType: 'Ruby', active: 8, priced: 7 }).replace('7', 'N').replace('8', 'M').replace('Ruby', '<Type>'),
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
