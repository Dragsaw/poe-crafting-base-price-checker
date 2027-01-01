import { afterEach, describe, expect, it, vi } from 'vitest';

import { FOOTER_LEGEND_ITEMS } from '../list/FooterLegend';
import { closePage, find, selectMode } from '../mode/test-support';
import { TEST_LEAGUE } from '../test-support/artifact-server';
import { settleTo } from '../test-support/dom';
import { blur, typeInto } from '../test-support/threshold-input';
import { answerChances, rowsOf } from './craft/craft-test-support';
import { stubWorker } from './stash-search/stash-test-support';
import {
  all,
  cellOf,
  choose,
  clickOn,
  jackpotRows,
  OLD_LEAGUE,
  openJackpots,
  openMode,
  pick,
  pricedAt,
  pricedSet,
  published,
  scarceControl,
  setOf,
  statement,
  statId,
  texts,
  triple,
  type Triple,
} from './test-support';

const experience = Object.values(
  import.meta.glob<string>('../../../../docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
)[0];

afterEach(() => {
  closePage();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const NO_MATCH = 'Nothing matches these filters at 0.25 div.';
const PAST_TRIPLES = 'The Leaderboard prices three modifiers at a time.';
const AT_FOUR = `${PAST_TRIPLES} For four, see Jackpots.`;
const PAST_FOUR = 'No jewel can have all of these modifiers.';
const PRICE_MEANING = 'The price of a triple is for a jewel with at least its three modifiers. The jewel can have a fourth.';
const PRICED = published(triple(['p1', 'p2', 's1']), pricedAt(3));
const UNSEARCHED: Triple = { entry: triple(['p1', 'p3', 's2']) };
const UNLISTED = published(triple(['p1', 'p4', 's3']), { state: 'no-listings' });
const BROKEN = published(triple(['p1', 'p5', 's4']), { state: 'unresolvable' });

describe('the statement', () => {
  it('shows state 53 when every price is from another league, and the group holds every triple (INV-12)', async () => {
    await openMode(['s1', 's2', 's3'].map((suffix) => published(triple(['p1', 'p2', suffix]), pricedAt(5, { league: OLD_LEAGUE }))));
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
    expect(find('[data-show-more="without-price"]')?.textContent).toBe('+ 3 without a price');
    expect(all('[data-triple-row], [data-column-header]')).toEqual([]);
    choose('view', 'craft');
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
  });

  it('takes the league from the config, not from the dataset (INV-12, INV-21)', async () => {
    const search = { lastSearchId: 'old', lastSearchLeague: OLD_LEAGUE };
    await openMode([published(triple(['p1', 'p2', 's1']), pricedAt(5, { league: OLD_LEAGUE }), search)]);
    expect(find('[data-header-bar] [data-league]')?.textContent).toBe(TEST_LEAGUE);
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
    clickOn(find('[data-show-more="without-price"]'));
    expect(all('[data-unpriced-row]')).toHaveLength(1);
    expect(all('[data-unpriced-row] a, [data-triple-row]')).toEqual([]);
  });

  it('shows state 53 on results of the earlier search, with no figure and no link of them (E03-REQ-13, INV-8, INV-23)', async () => {
    const search = { lastSearchId: 'old', lastSearchLeague: TEST_LEAGUE, lastAttemptedAt: new Date().toISOString() };
    const earlier = ([['s1', pricedAt(5)], ['s2', { state: 'no-listings' }], ['s3', { state: 'unresolvable' }]] as const).map(
      ([suffix, price]): Triple => ({
        entry: triple(['p1', 'p2', suffix]),
        published: { entryKey: `["rare-jewel-3mod","Ruby","explicit.stat_p1","explicit.stat_p2","explicit.stat_${suffix}"]`, price, ...search },
      }),
    );
    await openMode(earlier);
    clickOn(find('[data-show-more="without-price"]'));
    expect(all('[data-unpriced-row]').map((row) => cellOf(row, 'trust'))).toEqual(earlier.map(() => 'pending · not checked yet'));
    expect(all('[data-unpriced-row] a')).toEqual([]);
    expect(find('[data-no-price-group]')?.textContent).not.toMatch(/\d\.\d\d/);
    for (const view of ['jackpots', 'craft', 'leaderboard']) {
      choose('view', view);
      expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
      expect(all('[data-triple-row], [data-jackpot-row]')).toEqual([]);
      expect(find('[data-frame]')?.textContent).not.toContain('5.00');
    }
  });

  it('makes no jackpot row from results of the earlier search, also with one empty result (INV-8, INV-23)', async () => {
    const full = pricedSet([4, 5, 6, 7], { id: 'a' });
    const scarce = setOf([pricedAt(4), pricedAt(5), pricedAt(6), { state: 'no-listings' }], { id: 'b' });
    const earlier = [...full, ...scarce].map(({ entry, published: item }): Triple =>
      item === undefined ? { entry } : { entry, published: { ...item, entryKey: item.entryKey.replace('rare-jewel-min3', 'rare-jewel-3mod') } },
    );
    await openJackpots(earlier);
    clickOn(scarceControl());
    expect(jackpotRows()).toEqual([]);
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
  });

  it('counts the priced triples in state 54, not those that wait', async () => {
    await openMode([PRICED, UNSEARCHED, { entry: triple(['p1', 'p6', 's5']) }, { entry: triple(['p1', 'p7', 's6']) }]);
    expect(statement()).toBe(`1 of 4 triples have a price from ${TEST_LEAGUE} so far.`);
  });

  it('shows state 54 with counts that ignore the filters', async () => {
    stubWorker();
    await openMode([PRICED, UNSEARCHED, UNLISTED]);
    const firstPass = `1 of 3 triples have a price from ${TEST_LEAGUE} so far.`;
    expect(statement()).toBe(firstPass);
    pick('modifiers', statId('p2'));
    expect(statement()).toBe(firstPass);
    // Craft gives the count of each type in its section instead.
    choose('view', 'craft');
    answerChances();
    expect(texts('[data-craft-section] [data-list-statement]')).toHaveLength(1);
    expect(texts('[data-list-statement]')).not.toContain(firstPass);
  });

  it.each([
    ['during the first pass', [PRICED, UNSEARCHED]],
    ['after it', [PRICED, UNLISTED]],
  ])('shows state 55, never state 53, for a filter that matches only a triple without a price %s', async (_pass, triples) => {
    await openMode(triples);
    pick('modifiers', statId(triples.includes(UNSEARCHED) ? 'p3' : 'p4'));
    expect(texts('[data-list-statement]')).toEqual([NO_MATCH]);
    expect(find('[data-show-more="without-price"]')?.textContent).toBe('+ 1 without a price');
  });

  it('shows state 62 in the Leaderboard from the fourth chosen modifier on', async () => {
    await openMode([PRICED, UNSEARCHED]);
    pick('modifiers', statId('p1'), statId('p2'), statId('s1'));
    expect(statement()).not.toContain(PAST_TRIPLES);
    for (const [next, words] of [['p3', AT_FOUR], ['s2', PAST_FOUR]] as const) {
      pick('modifiers', statId(next));
      expect(statement()).toBe(words);
    }
  });

  it('shows state 53 before state 62', async () => {
    await openMode([UNSEARCHED, { entry: triple(['p1', 'p4', 's2']) }]);
    pick('modifiers', statId('p1'), statId('p3'), statId('p4'), statId('s2'));
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
  });

  it('shows state 53 before state 61 in Craft', async () => {
    await openMode([UNSEARCHED]);
    choose('view', 'craft');
    pick('modifiers', statId('p1'), statId('p3'), statId('s2'));
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
  });

  it('names the threshold that the player set in state 55', async () => {
    await openMode([published(triple(['p1', 'p2', 's1']), pricedAt(1))]);
    const field = find('[data-threshold-figure] input') as HTMLInputElement;
    typeInto(field, '2');
    blur(field);
    expect(statement()).toBe('Nothing matches these filters at 2.00 div.');
  });

  it('shows nothing after a complete pass with unlisted and unresolvable triples', async () => {
    await openMode([PRICED, UNLISTED, BROKEN]);
    expect(statement()).toBeUndefined();
  });

  it('prints the words of EXPERIENCE.md', () => {
    for (const words of [
      'No triple has a price from <league> yet.',
      'N of M triples have a price from <league> so far.',
      'Nothing matches these filters at N.NN div.',
      '+ N without a price',
      '2 prefixes, 1 suffix',
      '1 prefix, 2 suffixes',
      AT_FOUR,
      PAST_FOUR,
      PRICE_MEANING,
      'clear choices',
      'No modifier has these words.',
    ]) {
      expect(experience).toContain(`\`${words}\``);
    }
  });
});

describe('the words of the mode', () => {
  it('has its own footer in each view, and Crafting Bases keeps its items (E03-REQ-14, INV-15)', async () => {
    await openMode([PRICED]);
    for (const view of ['jackpots', 'craft', 'leaderboard']) {
      choose('view', view);
      expect(texts('[data-legend-item]')).toEqual([
        'no mark = current price',
        'roughunreliable price',
        'pendingno price yet',
        'brokencan no longer be priced',
        PRICE_MEANING,
        'Prices are live asking prices, not sales.',
      ]);
    }
    selectMode('crafting-bases');
    await settleTo('ready');
    expect(texts('[data-legend-meaning]')).toEqual(FOOTER_LEGEND_ITEMS.map(({ meaning }) => meaning));
  });

  it('names no EV, craft cost, expected value or jackpot, on screen or in a label', async () => {
    stubWorker();
    await openMode([PRICED, UNLISTED, BROKEN]);
    const shown = (): string | undefined => {
      const frame = find('[data-frame]')?.cloneNode(true) as HTMLElement | undefined;
      // The tab of the third view holds its name.
      frame?.querySelector('[data-view-options]')?.remove();
      // The strip names its own search.
      frame?.querySelector('[data-stash-strip]')?.remove();
      return frame?.textContent;
    };
    const words = (): string => [shown(), ...all('[aria-label]').filter((element) => element.closest('[data-stash-strip]') === null).map((element) => element.getAttribute('aria-label'))].join(' ');
    const forbidden = /\bEV\b|craft cost|expected value|jackpot/i;
    clickOn(find('[data-show-more="without-price"]'));
    expect(words()).not.toMatch(forbidden);
    choose('view', 'craft');
    answerChances();
    expect(rowsOf()).not.toEqual([]);
    expect(words()).not.toMatch(forbidden);
  });
});
