/** State 51 on the page: the shown league after a league change (FR-31, AD-19, E05-REQ-10). */

import type { DatasetEntry, TrackedEntry } from '@poe/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LEVEL_STORAGE_KEY } from '../level/level-storage';
import { MISSING_FIGURE } from '../list/row/ExpectedValueCell';
import { uncostableCopy, unitEmptyCopy } from '../list/list-statement';
import { FIXED_ROW_REASONS, VERDICT_WORDS } from '../list/row/trust-words';
import { RECIPE_COST_UNIT } from '../recipe/CraftRecipe';
import {
  belt,
  bows,
  cells,
  click,
  costLine,
  names,
  panelCell,
  panelRows,
  RATES,
  rowNamed,
  standardWorld,
  statement,
  staves,
} from '../recipe/craft-recipe/test-support';
import { JOINER } from '../shared/text';
import { TEST_LEAGUE } from '../test-support/artifact-server';
import { unmount } from '../test-support/dom';
import { hoursBefore, priced, rawEntry, unpriced } from '../test-support/list-fixtures';
import { pastDebounce, typeInto } from '../test-support/threshold-input';
import { blocksOf, downloadedText, ready } from './pick-up-filter-support';
import { frame, payoutField } from './test-support';

/** Two readings of one page must print the same ages. Only `Date` is faked: the debounce needs real timers. */
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T12:00:00Z') }); });

afterEach(() => {
  unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

type World = ReturnType<typeof standardWorld>;

const NEW_LEAGUE = 'The Next League';
const FIRST_LEAGUE = 'The First League';
const FROZEN_LABEL = `Frozen prices · ${TEST_LEAGUE} · 2026-11-07`;
const FROZEN_STATEMENT = `No prices from ${NEW_LEAGUE} yet. These are the last prices from ${TEST_LEAGUE}.`;
const NEWEST = '2026-11-07T22:01:46.912Z';
const OLDER = '2026-11-04T10:05:26Z';
const AFTER_CHANGE = '2026-12-01T08:00:00Z';

const amulet = rawEntry('Gold Amulet');
const recurveBow = rawEntry('Recurve Bow', 82, { categoryId: 'weapon.bow', className: 'Bows' });
const pruned: TrackedEntry = { ...rawEntry('Lost Belt'), status: 'pruned', prunedReason: 'never sells' };
/** The one entry that a page at item level 79 lists. */
const sash = rawEntry('Low Sash', 75);
const TRACKED = [bows, staves, belt, amulet, recurveBow, sash, pruned];

const oldSearch = (id: string): { readonly search: { readonly id: string; readonly league: string } } => ({ search: { id, league: TEST_LEAGUE } });
const OLD_PRICES: readonly DatasetEntry[] = [
  priced(bows, 1.07, OLDER, oldSearch('OldBows')),
  priced(staves, 2.03, OLDER, oldSearch('OldStaves')),
  priced(belt, 0.43, NEWEST, oldSearch('OldBelt')),
  priced(amulet, 0.31, OLDER, oldSearch('OldAmulet')),
  priced(recurveBow, 0.29, OLDER, oldSearch('OldBow')),
  priced(sash, 0.37, OLDER, oldSearch('OldSash')),
];

/** The files after the owner set `NEW_LEAGUE`. */
function changedWorld(dataset: readonly DatasetEntry[] = OLD_PRICES, overrides: Parameters<typeof standardWorld>[0] = {}): World {
  return standardWorld({ tracked: TRACKED, dataset, activeLeague: NEW_LEAGUE, ...overrides });
}

/** `OLD_PRICES` with the entries of `replacements` in place of theirs. */
function oldPricesWith(...replacements: readonly DatasetEntry[]): DatasetEntry[] {
  const keys = new Set(replacements.map((entry) => entry.entryKey));
  return [...replacements, ...OLD_PRICES.filter((entry) => !keys.has(entry.entryKey))];
}

function leagueRow(): HTMLElement {
  const found = frame().querySelector<HTMLElement>('[data-header-bar] [data-league]');
  if (found === null) {
    throw new Error('no league row rendered');
  }
  return found;
}

function hrefs(): string[] {
  return Array.from(frame().querySelectorAll('[data-expansion-panel] a'), (link) => link.getAttribute('href') ?? '');
}

function statementTexts(): string[] {
  return Array.from(frame().querySelectorAll('[data-list-statement]'), (node) => node.textContent);
}

/** The page's markup without the label and the statement of state 51, its generated ids made equal. */
function markup(): string {
  const copy = frame().cloneNode(true) as HTMLElement;
  copy.querySelector('[data-league]')?.replaceChildren();
  copy.querySelector('[data-list-statement="frozen-prices"]')?.remove();
  return copy.outerHTML.replaceAll(/mantine-[\w-]+|_r_\w+_/gu, 'id');
}

interface PageReading {
  readonly closed: string;
  readonly open: readonly string[];
  readonly links: readonly string[];
  readonly trust: readonly string[];
}

/** Reads the mounted page closed, then with each row opened in turn. */
function readPage(): PageReading {
  const closed = markup();
  const open: string[] = [];
  const links: string[] = [];
  const trust: string[] = [];
  for (const name of names()) {
    click(rowNamed(name));
    open.push(markup());
    links.push(...hrefs());
    trust.push(...panelRows().map((row) => panelCell(row, 'trust')));
    click(rowNamed(name));
  }
  return { closed, open, links, trust };
}

interface FullReading extends PageReading {
  readonly league: string;
  readonly cost: string;
  readonly filter: string;
}

async function fullReading(served: World, recipe: string): Promise<FullReading> {
  await ready(served, recipe);
  const page = { ...readPage(), league: leagueRow().textContent, cost: costLine() };
  return { ...page, filter: await downloadedText(served, recipe) };
}

/** The same files under the old league, checked to be no empty page, so an equal reading says something. */
async function readingBeforeTheChange(frozen: World, recipe = 'greater'): Promise<FullReading> {
  const reading = await fullReading({ ...frozen, activeLeague: TEST_LEAGUE }, recipe);
  expect(reading.league).toBe(TEST_LEAGUE);
  expect(reading.links.length).toBeGreaterThan(0);
  expect(reading.trust.join('\n')).toMatch(/priced \d+ days ago/u);
  expect(reading.cost).toContain(RECIPE_COST_UNIT);
  expect(blocksOf(reading.filter).length).toBeGreaterThan(0);
  return reading;
}

function expectNoOldPrice({ closed, open, links }: PageReading): void {
  const text = [closed, ...open].join('\n');
  expect(text).not.toMatch(/1\.07|2\.03|0\.31|0\.29|0\.43|0\.37/u);
  expect(frame().textContent).not.toMatch(/Frozen prices|last prices/u);
  expect(links.filter((href) => href.includes('Old'))).toEqual([]);
}

describe('while the active league has a price', () => {
  it('prints the league alone, though the old prices are newer', async () => {
    const own = priced(belt, 0.55, '2026-10-01T00:00:00Z', { league: NEW_LEAGUE });
    await ready(changedWorld(oldPricesWith(own)));
    expect(leagueRow().textContent).toBe(NEW_LEAGUE);
    expect(frame().textContent).not.toMatch(/Frozen prices|last prices/u);
  });
});

describe('after a league change (state 51)', () => {
  it.each(['greater', 'perfect'])('keeps the rows, order, EV cells, Craft Cost, links and filter under %s', async (recipe) => {
    const before = await readingBeforeTheChange(changedWorld(), recipe);
    expect(await fullReading(changedWorld(), recipe)).toEqual({ ...before, league: FROZEN_LABEL });
  });

  it('keeps the label when a view setting changes, and re-ranks the old prices', async () => {
    await ready(changedWorld());
    typeInto(payoutField(), '0.35');
    await pastDebounce();
    expect(names()).toContain('Wide Belt');
    expect(names()).not.toContain('Gold Amulet');
    expect(leagueRow().textContent).toBe(FROZEN_LABEL);
    const at82 = cells('ev');
    const seventyNine = [...frame().querySelectorAll('[data-level-toggle] button')].find((node) => node.textContent === '79');
    if (seventyNine === undefined) {
      throw new Error('no 79 on the level toggle');
    }
    click(seventyNine);
    expect(cells('ev')).not.toEqual(at82);
    expect(names()[0]).toBe('Low Sash');
    expect(cells('ev')[0]).toBe('0.37');
    expect(readPage().links).toEqual([expect.stringContaining('OldSash')]);
    expect(leagueRow().textContent).toBe(FROZEN_LABEL);
    expect(statementTexts()).toEqual([FROZEN_STATEMENT]);
  });

  it('states above the column header that the active league has no prices, and whose prices show', async () => {
    await ready(changedWorld());
    expect(statementTexts()).toEqual([FROZEN_STATEMENT]);
    expect(statement()?.previousElementSibling?.hasAttribute('data-header-bar')).toBe(true);
    expect(statement()?.nextElementSibling?.querySelector('[data-column-header]')).not.toBeNull();
  });

  it('keeps its statement above that of a unit with no row', async () => {
    const tracked = [belt, pruned];
    await ready(changedWorld(OLD_PRICES, { tracked }));
    const classes = [...frame().querySelectorAll('[data-column-header] button')].find((node) => node.textContent === 'Item classes');
    if (classes === undefined) {
      throw new Error('no Item classes on the unit control');
    }
    click(classes);
    expect(statementTexts()).toEqual([FROZEN_STATEMENT, unitEmptyCopy('class', 0.25, 82)]);
  });

  it('keeps the old prices when only exchange rates of the new league arrive, and states both conditions', async () => {
    const rates = RATES.map((rate) => ({ ...rate, league: NEW_LEAGUE }));
    await ready(changedWorld(OLD_PRICES, { rates }));
    expect(leagueRow().textContent).toBe(FROZEN_LABEL);
    expect(statementTexts()).toEqual([FROZEN_STATEMENT, uncostableCopy('greater')]);
    expect(costLine()).not.toContain(RECIPE_COST_UNIT);
    expect(cells('ev')).toEqual(expect.arrayContaining(['0.43', '0.37', '0.31', '0.29']));
    expect(readPage().links.filter((href) => href.includes('OldBelt'))).toHaveLength(1);
  });

  it('keeps an old price without its link when a search of the new league gave no price', async () => {
    const searched = priced(belt, 0.43, NEWEST, { search: { id: 'NewBelt', league: NEW_LEAGUE } });
    await ready(changedWorld(oldPricesWith(searched)));
    expect(leagueRow().textContent).toBe(FROZEN_LABEL);
    expect(cells('ev')).toContain('0.43');
    const { links } = readPage();
    expect(links.filter((href) => href.includes('Belt'))).toEqual([]);
    expect(links).toHaveLength(OLD_PRICES.length - 1);
  });

  it('keeps the old prices beside a tracked entry that was never searched', async () => {
    await ready(changedWorld(OLD_PRICES, { tracked: [rawEntry('Unseen Belt'), ...TRACKED] }));
    expect(leagueRow().textContent).toBe(FROZEN_LABEL);
    expect(cells('ev')).toContain('0.43');
  });

  it('prints the label as plain text in the league row', async () => {
    await ready(changedWorld());
    expect(leagueRow().textContent).toBe('Frozen prices · Forbidden Rites · 2026-11-07');
    expect(leagueRow().childElementCount).toBe(0);
  });

  it('marks an old price by its real age, and a recent one not at all', async () => {
    const recent = priced(belt, 0.43, hoursBefore(Date.now(), 1), { league: TEST_LEAGUE });
    await ready(changedWorld(oldPricesWith(recent)));
    click(rowNamed('Gold Amulet'));
    expect(panelRows().map((row) => panelCell(row, 'trust')).join('\n')).toMatch(/^rough · priced \d+ days ago$/u);
    click(rowNamed('Gold Amulet'));
    click(rowNamed('Wide Belt'));
    expect(panelRows().map((row) => panelCell(row, 'trust'))).toEqual(['']);
  });

  it.each([
    ['first', [2, 0, 1, 3, 4]],
    ['in the middle', [0, 1, 2, 3, 4]],
    ['last', [0, 1, 3, 4, 2]],
  ] as const)('dates the label by the newest price when it is %s, and never by a newer pruned one', async (_place, order) => {
    const entries = [bows, staves, belt, amulet, recurveBow];
    const tracked = [pruned, ...order.flatMap((index) => entries[index] ?? [])];
    const dataset = [priced(pruned, 9, AFTER_CHANGE), ...order.flatMap((index) => OLD_PRICES[index] ?? [])];
    await ready(changedWorld(dataset, { tracked }));
    expect(leagueRow().textContent).toBe(FROZEN_LABEL);
  });

  it.each([
    ['a newer pruned price of another old league', [priced(pruned, 9, AFTER_CHANGE, { league: FIRST_LEAGUE }), ...OLD_PRICES]],
    ['a new price of a pruned entry', [priced(pruned, 9, AFTER_CHANGE, { league: NEW_LEAGUE }), ...OLD_PRICES]],
    [
      'a new no-listings result',
      oldPricesWith(unpriced(amulet, { state: 'no-listings' }, AFTER_CHANGE, { id: 'NewAmulet', league: NEW_LEAGUE })),
    ],
  ] as const)('keeps the label and the old prices beside %s', async (_case, dataset) => {
    const before = await readingBeforeTheChange(changedWorld(dataset));
    expect(await fullReading(changedWorld(dataset), 'greater')).toEqual({ ...before, league: FROZEN_LABEL });
  });

  it('shows the second league only when a third becomes active', async () => {
    const first = priced(amulet, 7.77, '2026-06-01T00:00:00Z', { league: FIRST_LEAGUE, search: { id: 'FirstAmulet', league: FIRST_LEAGUE } });
    const frozen = changedWorld(oldPricesWith(first));
    const before = await readingBeforeTheChange(frozen);
    const after = await fullReading(frozen, 'greater');
    expect(after).toEqual({ ...before, league: FROZEN_LABEL });
    expect([after.closed, ...after.open].join('\n')).not.toContain('7.77');
    expect(after.links.filter((href) => href.includes('First'))).toEqual([]);
  });
});

describe('from the first price of the new league', () => {
  const rates = RATES.map((rate) => ({ ...rate, league: NEW_LEAGUE }));
  const firstPrice = priced(belt, 0.55, AFTER_CHANGE, { league: NEW_LEAGUE, search: { id: 'NewBelt', league: NEW_LEAGUE } });

  it('ends the label and every old price together, on the reload that brings it', async () => {
    await ready(changedWorld());
    expect(leagueRow().textContent).toBe(FROZEN_LABEL);
    unmount();

    const after = changedWorld(oldPricesWith(firstPrice), { rates });
    await ready(after);
    expect(leagueRow().textContent).toBe(NEW_LEAGUE);
    expect(names()[0]).toBe('Wide Belt');
    expect(cells('rank')).toEqual(['1', '', '', '', '', '']);
    expect(cells('ev')).toEqual(['0.55', ...Array.from({ length: 5 }, () => MISSING_FIGURE)]);
    expect(statementTexts()).toEqual([]);
    const page = readPage();
    expectNoOldPrice(page);
    expect(page.links).toHaveLength(1);
    expect(page.links[0]).toContain('NewBelt');
    const mismatch = [VERDICT_WORDS.pending, FIXED_ROW_REASONS['league-mismatch']].join(JOINER);
    expect(page.trust.filter((text) => text === mismatch)).toHaveLength(5);
    expect(blocksOf(await downloadedText(after))).toEqual(['Wide Belt: Rarity Normal, ItemLevel >= 82 → sell-raw']);
  });

  it('shows no old price when the new one is below the Payout Threshold', async () => {
    await ready(changedWorld(oldPricesWith(priced(belt, 0.01, AFTER_CHANGE, { league: NEW_LEAGUE })), { rates }));
    expect(leagueRow().textContent).toBe(NEW_LEAGUE);
    expect(names()).not.toContain('Wide Belt');
    expectNoOldPrice(readPage());
  });

  it('shows no old price when the new one is above the Crafting Item Level', async () => {
    localStorage.setItem(LEVEL_STORAGE_KEY, '79');
    await ready(changedWorld(oldPricesWith(priced(bows, 5, AFTER_CHANGE, { league: NEW_LEAGUE })), { rates }));
    expect(leagueRow().textContent).toBe(NEW_LEAGUE);
    expect(names()).toContain('Low Sash');
    expect(cells('ev').every((cell) => cell === MISSING_FIGURE)).toBe(true);
    const page = readPage();
    expectNoOldPrice(page);
    expect(page.links).toEqual([]);
    expect(page.trust).toContain([VERDICT_WORDS.pending, FIXED_ROW_REASONS['league-mismatch']].join(JOINER));
  });
});

describe('with no price that counts (state 23)', () => {
  it.each([
    ['no price', []],
    ['a price of a pruned entry only', [priced(pruned, 9, NEWEST)]],
    ['a price of an untracked entry only', [priced(rawEntry('Untracked Belt'), 9, NEWEST)]],
  ] as const)('prints the active league and the honest-empty statement on %s', async (_case, dataset) => {
    await ready(changedWorld(dataset));
    expect(leagueRow().textContent).toBe(NEW_LEAGUE);
    expect(statement()?.dataset['listStatement']).toBe('honest-empty');
    expect(statement()?.textContent).toContain(NEW_LEAGUE);
  });
});
