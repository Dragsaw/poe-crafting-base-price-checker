import { afterEach, describe, expect, it } from 'vitest';

import { FOOTER_LEGEND_ITEMS } from '../list/FooterLegend';
import { closePage, find, selectMode } from '../mode/test-support';
import { TEST_LEAGUE } from '../test-support/artifact-server';
import { settleTo } from '../test-support/dom';
import { blur, typeInto } from '../test-support/threshold-input';
import { all, choose, clickOn, OLD_LEAGUE, openMode, pick, pricedAt, published, statement, statId, texts, triple, type Triple } from './test-support';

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
});

const NO_MATCH = 'Nothing matches these filters at 0.25 div.';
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
    choose('view', 'synergy');
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
  });

  it('shows state 54 with counts that ignore the filters', async () => {
    await openMode([PRICED, UNSEARCHED, UNLISTED]);
    const firstPass = `1 of 3 triples have a price from ${TEST_LEAGUE} so far.`;
    expect(statement()).toBe(firstPass);
    pick('modifiers', statId('p2'));
    expect(statement()).toBe(firstPass);
    choose('view', 'synergy');
    expect(statement()).toBe(firstPass);
  });

  it.each([
    ['during the first pass', [PRICED, UNSEARCHED]],
    ['after it', [PRICED, UNLISTED]],
  ])('shows state 55, never state 53, for a filter that matches only a triple without a price %s', async (_pass, triples) => {
    await openMode(triples);
    pick('modifiers', statId(triples.includes(UNSEARCHED) ? 'p3' : 'p4'));
    expect(texts('[data-list-statement]')).toEqual([NO_MATCH]);
    expect(find('[data-show-more="without-price"]')?.textContent).toBe('+ 1 without a price');
    // The anchors of the triple are rows of the other view.
    choose('view', 'synergy');
    expect(statement()).not.toBe(NO_MATCH);
    expect(statement() ?? '').not.toContain('No triple');
  });

  it('shows state 55 in Synergy when no anchor holds the chosen modifiers, and no heading', async () => {
    await openMode([PRICED, UNSEARCHED]);
    choose('view', 'synergy');
    pick('modifiers', statId('p2'), statId('p3'));
    expect(statement()).toBe(NO_MATCH);
    expect(all('[data-list-heading]')).toEqual([]);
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
      'median N.NN div',
      'best N.NN div',
      'N of M qualify (P%)',
      '2 prefixes, 1 suffix',
      '1 prefix, 2 suffixes',
      'no price yet',
      'none qualify',
    ]) {
      expect(experience).toContain(`\`${words}\``);
    }
  });
});

describe('the words of the mode', () => {
  it('has its own footer, and Crafting Bases keeps its items (INV-15)', async () => {
    await openMode([PRICED]);
    expect(texts('[data-legend-item]')).toEqual([
      'no mark = current price',
      'roughunreliable price',
      'pendingno price yet',
      'brokencan no longer be priced',
      'Prices are live asking prices, not sales.',
    ]);
    selectMode('crafting-bases');
    await settleTo('ready');
    expect(texts('[data-legend-meaning]')).toEqual(FOOTER_LEGEND_ITEMS.map(({ meaning }) => meaning));
  });

  it('names no EV, craft cost, expected value or jackpot, on screen or in a label', async () => {
    await openMode([PRICED, UNLISTED, BROKEN]);
    const words = (): string => [find('[data-frame]')?.textContent, ...all('[aria-label]').map((element) => element.getAttribute('aria-label'))].join(' ');
    const forbidden = /\bEV\b|craft cost|expected value|jackpot/i;
    clickOn(find('[data-show-more="without-price"]'));
    expect(words()).not.toMatch(forbidden);
    choose('view', 'synergy');
    expect(words()).not.toMatch(forbidden);
  });
});
