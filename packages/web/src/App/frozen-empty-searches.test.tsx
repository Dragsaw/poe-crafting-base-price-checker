/** Empty searches of the new league beside old prices, before and after its first price (AD-9, AD-19, state 51). */

import type { DatasetEntry } from '@poe/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { MISSING_FIGURE } from '../list/row/ExpectedValueCell';
import { NO_LISTINGS_LINE } from '../list/row/trust-words';
import { cells, click, names, panelCell, panelRows, RATES, rowNamed, standardWorld } from '../recipe/craft-recipe/test-support';
import { TEST_LEAGUE } from '../test-support/artifact-server';
import { unmount } from '../test-support/dom';
import { priced, rawEntry } from '../test-support/list-fixtures';
import { blocksOf, downloadedText, ready } from './pick-up-filter-support';
import { frame } from './test-support';

/** Two readings of one page must print the same ages. Only `Date` is faked: the debounce needs real timers. */
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T12:00:00Z') }); });

afterEach(() => {
  unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const NEW_LEAGUE = 'The Next League';
const OBSERVED = '2026-11-04T10:05:26Z';
const [amulet, belt, ring] = [rawEntry('Gold Amulet'), rawEntry('Wide Belt'), rawEntry('Gold Ring')];
const oldPrice = (entry: typeof amulet, price: number): DatasetEntry =>
  priced(entry, price, OBSERVED, { search: { id: 'Old', league: TEST_LEAGUE } });
const OLD = [oldPrice(amulet, 1.31), oldPrice(belt, 2.43), oldPrice(ring, 0.67)];
/** What sync leaves after an empty search of the new league while the old prices show. */
const EMPTY = OLD.map((entry): DatasetEntry => ({ ...entry, lastSearchId: 'Empty', lastSearchLeague: NEW_LEAGUE, lastSearchEmpty: true }));

const worldWith = (dataset: readonly DatasetEntry[], rateLeague = TEST_LEAGUE) =>
  standardWorld({ tracked: [amulet, belt, ring], dataset, activeLeague: NEW_LEAGUE, rates: RATES.map((rate) => ({ ...rate, league: rateLeague })) });

const leagueText = (): string => frame().querySelector('[data-header-bar] [data-league]')?.textContent ?? '';

function expansion(name: string): { readonly trust: string[]; readonly links: string[] } {
  click(rowNamed(name));
  const trust = panelRows().map((row) => panelCell(row, 'trust'));
  const links = Array.from(frame().querySelectorAll('[data-expansion-panel] a'), (link) => link.getAttribute('href') ?? '');
  click(rowNamed(name));
  return { trust, links };
}

async function readPage(dataset: readonly DatasetEntry[]) {
  const world = worldWith(dataset);
  await ready(world);
  const page = { league: leagueText(), names: names(), ranks: cells('rank'), ev: cells('ev'), trust: names().map((name) => expansion(name).trust) };
  const filter = blocksOf(await downloadedText(world));
  unmount();
  return { ...page, filter };
}

it('keeps the label, the rows, the order, the prices and the filter while no price of the new league exists', async () => {
  const before = await readPage(OLD);
  expect(before.league).toContain('Frozen prices');
  expect(before.ev).toEqual(['2.43', '1.31', '0.67']);
  expect(await readPage(EMPTY)).toEqual(before);
});

it('reads as no listings, with the link to its search, from the first price of the new league', async () => {
  const first = priced(belt, 0.55, '2026-12-01T08:00:00Z', { league: NEW_LEAGUE, search: { id: 'First', league: NEW_LEAGUE } });
  await ready(worldWith([...EMPTY.filter(({ entryKey }) => entryKey !== first.entryKey), first], NEW_LEAGUE));
  expect(leagueText()).toBe(NEW_LEAGUE);
  expect(names()[0]).toBe('Wide Belt');
  expect(cells('ev')).toEqual(['0.55', MISSING_FIGURE, MISSING_FIGURE]);
  for (const name of ['Gold Amulet', 'Gold Ring']) {
    const { trust, links } = expansion(name);
    expect(trust.join('')).toContain(NO_LISTINGS_LINE);
    expect(links).toEqual([expect.stringMatching(/Empty$/u)]);
  }
});
