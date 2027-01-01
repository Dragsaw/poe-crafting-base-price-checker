import { act, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closePage, find, selectMode } from '../../mode/test-support';
import { TEST_LEAGUE } from '../../test-support/artifact-server';
import { cssNumber } from '../../test-support/css-number';
import { flush, mount, unmount } from '../../test-support/dom';
import { hover } from '../../test-support/hover';
import { button, FakeWorker, plainAnswer, press, SOME_TRIPLES, stubClipboard, stubWorker, worker } from '../stash-search/stash-test-support';
import { all, around, cellOf, choose, clickOn, openMode, pick, pricedAt, published, statId, textOf, texts, triple } from '../test-support';
import { answerChances, buyOf, craftText, hitsOf, invented, openCraft, realChances, rowsOf, setThreshold, sure, statementKinds, thresholdHeading } from './craft-test-support';
import { magicSearchHref } from './magic-search-link';
import { useCraftChances } from './use-craft-chances';

beforeEach(stubWorker);
afterEach(() => {
  closePage();
  localStorage.clear();
  vi.unstubAllGlobals();
});

/** One Ruby and one Emerald triple, and a third modifier that makes each Ruby chance of `p1` less than certain. */
const TRIPLES = [
  published(triple(['p1', 'p2', 's1'], { archetypeTags: ['sword'] }), pricedAt(12)),
  published(triple(['p1', 'p3', 's1'], { archetypeTags: ['mace'] }), pricedAt(1.5)),
  published(triple(['p1', 'p4', 's1'], { jewelType: 'Emerald', archetypeTags: ['bow'] }), pricedAt(3)),
];
const buys = (): string[] => rowsOf().map((row) => buyOf(row));
const both = (...names: readonly string[]): string => names.map((name) => textOf(name)).join(' + ');
const activeList = (): string | undefined => find('[data-craft-list-options] [aria-current]')?.textContent;
/** An invented chance of one half, for one row. */
const halfOf = (statIds: readonly string[]) => ({ statIds, hit: sure(0.5), jackpot: sure(0) });
const onePair = (...names: readonly string[]) => invented([halfOf(names.map((name) => statId(name)))]);

describe('the tab and its switch (E07-REQ-06)', () => {
  it('stands between the two other views, and starts its worker only when it opens', async () => {
    await openMode(TRIPLES);
    expect(texts('[data-view-option]')).toEqual(['Leaderboard', 'Craft', 'Jackpots']);
    expect(find('[data-craft-list-options]')).toBeUndefined();
    expect(FakeWorker.all).toHaveLength(1);
    choose('view', 'craft');
    expect(FakeWorker.all).toHaveLength(2);
    expect(worker('chances').log).toEqual(['Ruby 0.25']);
  });

  it('opens on pairs, with the single modifiers first in the switch, and keeps the choice', async () => {
    await openCraft(TRIPLES);
    expect(texts('[data-craft-list-option]')).toEqual(['Single modifiers', 'Pairs']);
    expect(find('[data-craft-list-options]')?.getAttribute('aria-label')).toBe('Magic jewels with');
    expect(activeList()).toBe('Pairs');
    expect(buys()).toContain(both('p1', 's1'));
    const { length } = worker('chances').requests;
    choose('craft-list', 'singles');
    expect(worker('chances').requests).toHaveLength(length);
    expect(buys()).toContain(textOf('p1'));
    expect(buys()).not.toContain(both('p1', 's1'));
    choose('view', 'leaderboard');
    choose('view', 'craft');
    expect(activeList()).toBe('Single modifiers');
  });

  it('ends its worker when it closes, and both when the player leaves the mode (INV-15)', async () => {
    await openCraft(TRIPLES);
    const chances = worker('chances');
    choose('view', 'jackpots');
    expect(find('[data-craft-list-options]')).toBeUndefined();
    expect([chances.isTerminated, worker().isTerminated]).toEqual([true, false]);
    choose('view', 'craft');
    selectMode('crafting-bases');
    expect(FakeWorker.all.map(({ isTerminated }) => isTerminated)).toEqual([true, true, true]);
  });

  it('leaves the stash searches on while the chances are calculated', async () => {
    const written: string[] = [];
    stubClipboard((text) => {
      written.push(text);
      return Promise.resolve();
    });
    await openMode(TRIPLES);
    choose('view', 'craft');
    worker().answerAll(plainAnswer);
    await press(button('good', 'Ruby'));
    expect(written).toEqual(['Ruby good 0.25']);
    expect(statementKinds()).toEqual(['craft-introduction', 'calculating']);
    answerChances();
    expect(rowsOf()).not.toEqual([]);
  });
});

describe('the list and the worker (E07-REQ-06)', () => {
  it('shows state 71 under the introduction until all three types have an answer', async () => {
    await openMode(TRIPLES);
    choose('view', 'craft');
    for (const jewelType of ['Ruby', 'Emerald', 'Sapphire']) {
      expect(worker('chances').last.jewelType).toBe(jewelType);
      expect(statementKinds()).toEqual(['craft-introduction', 'calculating']);
      expect(rowsOf()).toEqual([]);
      worker('chances').answer(realChances(worker('chances').last));
    }
    expect(statementKinds()).toEqual(['craft-introduction']);
    expect(rowsOf()).not.toEqual([]);
  });

  it('keeps the last list with its own limit until the three new answers are there', async () => {
    await openCraft(TRIPLES);
    const before = buys();
    expect(before).toContain(both('p3', 's1'));
    expect(thresholdHeading()).toBe('0.25 div or more');
    await setThreshold('2');
    for (let answered = 0; answered < 3; answered++) {
      expect([thresholdHeading(), buys()]).toEqual(['0.25 div or more', before]);
      worker('chances').answer(realChances(worker('chances').last));
    }
    expect(thresholdHeading()).toBe('2.00 div or more');
    expect(buys()).not.toContain(both('p3', 's1'));
  });

  it('never shows a late answer under the limit that came back', async () => {
    await openCraft(TRIPLES);
    const before = [thresholdHeading(), buys(), hitsOf(rowsOf())];
    await setThreshold('2');
    worker('chances').answer(realChances(worker('chances').last));
    expect(worker('chances').last).toMatchObject({ jewelType: 'Emerald', threshold: 2 });
    await setThreshold('0.25');
    worker('chances').answer(realChances(worker('chances').last));
    expect([thresholdHeading(), buys(), hitsOf(rowsOf())]).toEqual(before);
    answerChances();
    expect([thresholdHeading(), buys(), hitsOf(rowsOf())]).toEqual(before);
  });

  it('follows each other filter at once, with no new request', async () => {
    await openCraft(TRIPLES);
    const { length } = worker('chances').requests;
    choose('jewel-type', 'Ruby');
    expect(new Set(rowsOf().map((row) => cellOf(row, 'type')))).toEqual(new Set(['Ruby']));
    pick('archetype', 'mace');
    expect(buys()).not.toContain(both('p2', 's1'));
    expect(buys()).toContain(both('p3', 's1'));
    pick('modifiers', statId('p1'));
    expect(buys()).toEqual([both('p1', 's1')]);
    expect(worker('chances').requests).toHaveLength(length);
  });

  it('shows 20 rows, then the control for the rest', async () => {
    await openCraft(around('p1', 15, () => 1));
    expect(rowsOf()).toHaveLength(20);
    clickOn(find('[data-expand-affordance="craft-ranked"]'));
    expect(rowsOf().length).toBeGreaterThan(20);
    // Each list grows alone.
    choose('craft-list', 'singles');
    expect(rowsOf()).toHaveLength(20);
  });

  it('closes a list again that falls to 20 rows or fewer', async () => {
    await openCraft(around('p1', 15, () => 1));
    clickOn(find('[data-expand-affordance="craft-ranked"]'));
    pick('modifiers', statId('p1'), statId('sp1r0'));
    expect(rowsOf()).toHaveLength(1);
    pick('modifiers', statId('p1'), statId('sp1r0'));
    expect(rowsOf()).toHaveLength(20);
  });

  it('works in StrictMode, and gives nothing before the first set', () => {
    const seen: unknown[] = [];
    function Probe(): undefined {
      seen.push(useCraftChances(SOME_TRIPLES, 1).chances?.map(({ jewelType }) => jewelType));
    }
    mount(
      <StrictMode>
        <Probe />
      </StrictMode>,
    );
    expect(seen.at(-1)).toBeUndefined();
    answerChances();
    expect(seen.at(-1)).toEqual(['Ruby', 'Emerald', 'Sapphire']);
    unmount();
    expect(FakeWorker.all.every(({ isTerminated }) => isTerminated)).toBe(true);
  });
});

describe('the words above the list (E07-REQ-07, INV-11)', () => {
  it('adds the line about builds while an Archetype is chosen', async () => {
    await openCraft(TRIPLES);
    expect(craftText('craft-introduction')).toContain('It assumes that every modifier is equally likely');
    expect(craftText('every-build')).toBeUndefined();
    pick('archetype', 'sword');
    expect(statementKinds()).toEqual(['craft-introduction', 'every-build']);
    expect(craftText('every-build')).toContain('valuable jewels of other Archetypes');
    choose('craft-list', 'singles');
    expect(statementKinds()).toEqual(['craft-introduction', 'every-build', 'single-alone']);
  });
});

const markOf = (row: HTMLElement | undefined, cell: 'hit' | 'jackpot'): HTMLElement | undefined =>
  row?.querySelector<HTMLElement>(`[data-cell="${cell}"] [data-row-mark]`) ?? undefined;

describe('the mark beside a chance (INV-18)', () => {
  it('stands on the one that prints another percent without its rough prices, and says so', async () => {
    // 12.00 div on one listing, and 1.50 div on many: both are hits, and only the first is a jackpot.
    await openCraft([published(triple(['p1', 'p2', 's1']), pricedAt(12, { listings: 1 })), published(triple(['p1', 'p2', 's2']), pricedAt(1.5))]);
    const row = rowsOf().find((candidate) => buyOf(candidate) === both('p1', 's1'));
    expect([cellOf(row, 'hit'), cellOf(row, 'jackpot')]).toEqual(['100%', '100%']);
    expect([markOf(row, 'hit'), markOf(row, 'jackpot')?.dataset['rowMark']]).toEqual([undefined, 'rough']);
    hover(markOf(row, 'jackpot'));
    await flush();
    expect(document.querySelector('[data-mark-tooltip]')?.textContent).toBe('rough · old or thin prices raise this chance. Without them it is 0%');
  });

  it('stands on no chance of current prices, and each figure ends at one x', async () => {
    await openCraft(TRIPLES);
    expect(all('[data-cell="hit"] [data-row-mark], [data-cell="jackpot"] [data-row-mark]')).toEqual([]);
    expect(all('[data-cell="hit"] [data-mark-slot], [data-cell="jackpot"] [data-mark-slot]')).toHaveLength(rowsOf().length * 2);
  });
});

describe('a row (E07-REQ-08)', () => {
  it('prints each modifier on its line, both chances, and the best third modifiers with price and mark', async () => {
    await openCraft([
      published(triple(['p1', 'p2', 's1']), pricedAt(12, { listings: 1 })),
      published(triple(['p1', 'p3', 's1']), pricedAt(1.5)),
      published(triple(['p1', 's1', 's2']), pricedAt(0.1)),
    ]);
    const row = rowsOf().find((candidate) => buyOf(candidate) === both('p1', 's1'));
    expect([cellOf(row, 'rank'), cellOf(row, 'type')]).toEqual(['1', 'Ruby']);
    // With `s2` first, either prefix can still come: each finished jewel holds a set of 1.50 or 12.00 div.
    expect([cellOf(row, 'hit'), cellOf(row, 'jackpot')]).toEqual(['100%', '50%']);
    const lines = [...(row?.querySelectorAll<HTMLElement>('[data-completion]') ?? [])];
    expect(lines.map((line) => [cellOf(line, 'third'), cellOf(line, 'price'), line.querySelector<HTMLElement>('[data-row-mark]')?.dataset['rowMark'] ?? ''])).toEqual([
      [textOf('p2'), '12.00', 'rough'],
      [textOf('p3'), '1.50', ''],
    ]);
    hover(lines[0]?.querySelector('[data-row-mark]') ?? undefined);
    await flush();
    expect(document.querySelector('[data-mark-tooltip]')?.textContent).toBe('rough · only 1 listing');
    // Above the mark: to its right the words would cover the link.
    expect(document.querySelector('[data-mark-tooltip]')?.parentElement?.style.top).toBe('-6px');
  });

  it('lists the three dearest third modifiers', async () => {
    await openCraft([2, 9, 4, 7].map((price, index) => published(triple(['p1', `p${String(index + 2)}`, 's1']), pricedAt(price))));
    const row = rowsOf().find((candidate) => buyOf(candidate) === both('p1', 's1'));
    expect([...(row?.querySelectorAll('[data-cell="price"]') ?? [])].map((price) => price.textContent)).toEqual(['9.00', '7.00', '4.00']);
  });

  it('prints the first chance largest, each chance under its heading, and a rule between two rows', async () => {
    await openCraft(TRIPLES);
    const rows = rowsOf();
    const styleOf = (cell: string): CSSStyleDeclaration | undefined => rows[0]?.querySelector<HTMLElement>(`[data-cell="${cell}"]`)?.style;
    expect(cssNumber(styleOf('hit')?.fontSize ?? '')).toBeGreaterThan(cssNumber(styleOf('jackpot')?.fontSize ?? ''));
    expect([styleOf('hit')?.justifyContent, styleOf('jackpot')?.justifyContent]).toEqual(['flex-end', 'flex-end']);
    expect(all('[data-craft-list] [data-column-header] > div').map(({ style }) => style.textAlign)).toEqual(['right', '', '', 'right', 'right', '', '']);
    expect([rows[0], rows.at(-1)].map((row) => row?.style.borderBottom.includes('transparent'))).toEqual([false, true]);
  });

  it('prints the id of a modifier without a catalogue text, to buy and to add', async () => {
    await openCraft([published(triple(['p1', 'px2', 's1']), pricedAt(3))]);
    expect(buys()).toContain(`${statId('px2')} + ${textOf('s1')}`);
    expect(cellOf(rowsOf().find((row) => buyOf(row) === both('p1', 's1')), 'third')).toBe(statId('px2'));
  });

  it('joins the two modifiers of a pair to add, under its own heading', async () => {
    await openCraft(TRIPLES);
    choose('craft-list', 'singles');
    const row = rowsOf().find((candidate) => buyOf(candidate) === textOf('p2'));
    expect(row?.querySelector('[data-cell="third"]')?.textContent).toBe(`${textOf('p1')} · ${textOf('s1')}`);
    expect(texts('[data-craft-list] [data-column-header] > div')[5]).toBe('Best pairs to add (div)');
  });

  it('sets the words of a minimum in a quieter tone, and a chance of nothing in the quietest', async () => {
    const pair = { statIds: [statId('p1'), statId('s1')], hit: { ...sure(0.318), atMost: 0.9 }, jackpot: { ...sure(0), atMost: 0.9 } };
    await openCraft(TRIPLES, invented([pair]));
    const [row] = rowsOf();
    expect([cellOf(row, 'hit'), cellOf(row, 'jackpot')]).toEqual(['at least 31%', 'none yet']);
    const toneOf = (selector: string): string | undefined => row?.querySelector<HTMLElement>(selector)?.style.color;
    expect(new Set([toneOf('[data-cell="hit"]'), toneOf('[data-cell="hit"] span'), toneOf('[data-cell="jackpot"]')]).size).toBe(3);
  });

  it('says why a row has no best third modifier, by list and by the prices that miss', async () => {
    // The hit of `p2` with `s1` leaves one of them out.
    const priced = published(triple(['p1', 'p3', 's1']), pricedAt(5));
    await openCraft([priced], onePair('p2', 's1'));
    expect(cellOf(rowsOf()[0], 'completions')).toBe('No known third modifier reaches this price. It takes two more.');
    closePage();
    await openCraft([priced], (request) => ({ ...invented([])(request), singles: request.jewelType === 'Ruby' ? [halfOf([statId('p2')])] : [] }));
    choose('craft-list', 'singles');
    expect(cellOf(rowsOf()[0], 'completions')).toBe('No known pair reaches this price. It takes three more.');
    closePage();
    await openCraft([priced, { entry: triple(['p2', 'p3', 's1']) }], onePair('p2', 's1'));
    expect(cellOf(rowsOf('Ruby')[0], 'completions')).toBe('None known yet. Some prices are missing.');
  });
});

describe('the link (E07-REQ-10, INV-21)', () => {
  it('opens the search of the row in the league of the config, in a new tab, with its label', async () => {
    await openCraft(TRIPLES);
    for (const row of rowsOf()) {
      const jewelType = cellOf(row, 'type') === 'Ruby' ? 'Ruby' : 'Emerald';
      const names = buyOf(row).split(' + ');
      const link = row.querySelector('a');
      const statIds = names.map((name) => statId(name.replace('Increased ', '')));
      expect(link?.getAttribute('href')).toBe(magicSearchHref({ jewelType, statIds }, TEST_LEAGUE));
      expect([link?.target, link?.rel, link?.textContent.trim()]).toEqual(['_blank', 'noopener', 'Search']);
      expect(link?.querySelector('svg')).not.toBeNull();
      expect(link?.getAttribute('aria-label')).toBe(`Open the trade search for magic ${jewelType} jewels with ${names.join(' · ')}`);
    }
    const fetched = vi.spyOn(globalThis, 'fetch');
    const link = rowsOf()[0]?.querySelector('a');
    hover(link ?? undefined);
    act(() => {
      link?.focus();
    });
    await flush();
    expect(fetched).not.toHaveBeenCalled();
    fetched.mockRestore();
    expect(document.querySelector('link[rel="prefetch"], link[rel="preconnect"], link[rel="dns-prefetch"]')).toBeNull();
  });
});

describe('the frame of a list (E07-REQ-06)', () => {
  it('scrolls alone, takes the focus and has a name', async () => {
    await openCraft(TRIPLES);
    const frame = find('[data-craft-list="ranked"]');
    expect([frame?.style.overflowX, frame?.tabIndex, frame?.getAttribute('role'), frame?.getAttribute('aria-label')]).toEqual(['auto', 0, 'region', 'Pairs']);
    expect(cssNumber((frame?.firstElementChild as HTMLElement).style.minWidth)).toBeGreaterThan(800);
    expect(find('[data-view-bar]')?.style.flexWrap).toBe('wrap');
    act(() => {
      frame?.focus();
    });
    expect(document.activeElement).toBe(frame);
    // The page is never narrower than `content-min`, so these two hold the tab inside a window that is.
    expect([find('[data-craft]'), find('[data-view-bar]')].map((part) => part?.style.maxWidth.includes('100vw'))).toEqual([true, true]);
    // The introduction stays outside the part that scrolls.
    expect(all('[data-craft-list] [data-list-statement]')).toEqual([]);
  });
});
