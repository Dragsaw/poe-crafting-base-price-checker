import { describe, expect, it } from 'vitest';

import * as copy from './stash-search-copy';
import { ready } from './stash-test-support';

const experience = Object.values(
  import.meta.glob<string>('../../../../../docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md', { eager: true, query: '?raw', import: 'default' }),
)[0];

const coverage = (over: Parameters<typeof ready>[1], rest: Partial<copy.Coverage> = {}): string =>
  copy.coverageText({ jewelType: 'Emerald', name: 'jackpot', search: ready('', over), limit: 10, unpricedCount: 0, ...rest });

describe('the coverage line (E06-REQ-07)', () => {
  it.each([
    ['all found', coverage({ found: Array.from({ length: 32 }, () => 11) }, { unpricedCount: 3 }), 'Emerald Jackpot: finds all 32 triples with a price of 10.00 div or more. 3 more have no price yet. About 1 in 5 of the possible jewels that light up has such a price, so check each one.'],
    ['one found, one without a price', coverage({ found: [11] }, { unpricedCount: 1 }), 'Emerald Jackpot: finds the one triple with a price of 10.00 div or more. 1 more has no price yet. About 1 in 5 of the possible jewels that light up has such a price, so check each one.'],
    ['some left out, and the words of Good', coverage({ found: [9, 8], leftOut: [3.456, 2], markedKinds: 14, worthKinds: 10 }, { name: 'good', limit: 1.5 }), 'Emerald Good: finds 2 of 4 triples with a price of 1.50 div or more. The highest price it misses is 3.46 div. Most of the possible jewels that light up have such a price, but check each one. A jewel that stays dark can still be valuable.'],
    ['1.5 rounds to 1 in 2', coverage({ markedKinds: 15, worthKinds: 10 }), 'Emerald Jackpot: finds all 2 triples with a price of 10.00 div or more. About 1 in 2 of the possible jewels that light up has such a price, so check each one.'],
  ])('%s', (_case, line, expected) => {
    expect(line).toBe(expected);
  });
});

describe('the words in EXPERIENCE.md', () => {
  it.each([
    copy.STRIP_TITLE,
    copy.STRIP_HINT,
    copy.COVERAGE_HINT,
    copy.COPIED,
    copy.PREPARING_WORD,
    copy.COPY_REFUSED,
    copy.SEARCHES_UNAVAILABLE,
    copy.NAMES_CREDIT,
  ])('hold %s', (text) => {
    expect(experience).toContain(`\`${text}\``);
  });

  it('hold each sentence with a figure, in its template', () => {
    const templates = [
      [coverage({ found: [11, 11, 11] }), '<Type> <Search>: finds all N triples with a price of X.XX div or more.'],
      [coverage({ found: [11] }), '<Type> <Search>: finds the one triple with a price of X.XX div or more.'],
      [coverage({ found: [11], leftOut: [10.5, 10] }), '<Type> <Search>: finds N of M triples with a price of X.XX div or more. The highest price it misses is Y.YY div.'],
      [coverage({}, { unpricedCount: 7 }), 'N more have no price yet.'],
      [coverage({}, { unpricedCount: 1 }), '1 more has no price yet.'],
      [coverage({}), 'About 1 in N of the possible jewels that light up has such a price, so check each one.'],
      [coverage({ markedKinds: 10 }), 'Most of the possible jewels that light up have such a price, but check each one.'],
      [coverage({}, { name: 'good' }), 'A jewel that stays dark can still be valuable.'],
      [copy.noPriceText(['Ruby']), 'No <Types> prices yet.'],
      [copy.noneAtLimitText('Ruby', 10, 0), 'No <Type> triple has a price of X.XX div or more.'],
      [copy.noAccurateText('Ruby', 'good'), '<Type> <Search>: no search text works for these prices.'],
      [copy.jackpotGapText('Ruby', ready('', { leftOut: [12, 11] }).leftOut), '<Type> Jackpot misses N triples. The highest price among them is Y.YY div.'],
      [copy.jackpotGapText('Ruby', ready('', { leftOut: [12] }).leftOut), '<Type> Jackpot misses 1 triple, with a price of Y.YY div.'],
      [copy.copyLabel('Emerald', 'jackpot'), 'Copy the jackpot search for <Type>'],
      [copy.copyLabel('Emerald', 'good'), 'Copy the search for good <Type> jewels'],
    ] as const;
    for (const [printed, template] of templates) {
      expect(experience).toContain(`\`${template}\``);
      const pattern = template
        .replaceAll('.', String.raw`\.`)
        .replace('<Types>', '(?:Ruby|Ruby or Sapphire)')
        .replace('<Type>', '(?:Ruby|Emerald)')
        .replace('<Search>', '(?:Jackpot|Good)')
        .replaceAll(/X\\\.XX|Y\\\.YY/g, String.raw`\d+\.\d\d`)
        .replaceAll(/\b[NM]\b/g, String.raw`\d+`);
      expect(printed).toMatch(new RegExp(pattern));
    }
  });
});

it('prints a price below 0.01 div as such, and not as 0.00', () => {
  expect(coverage({ leftOut: [0.003] }, { name: 'good', limit: 0 })).toContain('The highest price it misses is < 0.01 div.');
});

it('joins the types in a sentence (E06-REQ-08)', () => {
  expect(copy.noPriceText(['Ruby'])).toBe('No Ruby prices yet.');
  expect(copy.noPriceText(['Ruby', 'Sapphire'])).toBe('No Ruby or Sapphire prices yet.');
  expect(copy.noPriceText(['Ruby', 'Emerald', 'Sapphire'])).toBe('No Ruby, Emerald or Sapphire prices yet.');
});
