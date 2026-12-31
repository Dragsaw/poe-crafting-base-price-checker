import { afterEach, describe, expect, it } from 'vitest';

import { TRADE_SEARCH_ROOT } from '../list/trade-link';
import { closePage, find } from '../mode/test-support';
import { TEST_LEAGUE } from '../test-support/artifact-server';
import { flush, rgb } from '../test-support/dom';
import { hover } from '../test-support/hover';
import { colors } from '../theme/tokens';
import { all, cellOf, clickOn, jackpotRows, OLD_LEAGUE, openJackpots, pricedAt, pricedSet, scarceControl, setNames, setOf, textOf, texts, type SetOptions, type Triple } from './test-support';

afterEach(() => {
  closePage();
  localStorage.clear();
});

const WARNING = ' · worth less with this modifier';
const SCARCE = 'inferred 3/4 · score leaves out the unlisted triple · can be much too high';
const UNLISTED = { state: 'no-listings' } as const;
const OLD = { days: 5 };
const THIN = { listings: 2 };

/** Three prices, with the unlisted triple in a middle place. */
const scarceSet = (options: object = {}, set: SetOptions = {}): Triple[] => setOf([pricedAt(5), UNLISTED, pricedAt(4, options), pricedAt(3)], set);

async function openRow(triples: readonly Triple[]): Promise<void> {
  await openJackpots(triples);
  clickOn(jackpotRows()[0]);
}

async function openScarce(triples: readonly Triple[]): Promise<void> {
  await openJackpots(triples);
  clickOn(scarceControl());
}

const lifts = (): string[] => texts('[data-lift-line] [data-cell="lift"]');

async function markWords(row: HTMLElement | undefined): Promise<string | undefined> {
  hover(row?.querySelector('[data-row-mark]'));
  await flush();
  return document.querySelector('[data-mark-tooltip]')?.textContent;
}

describe('a closed row (E05-REQ-08)', () => {
  it('shows each column, the prefixes before the suffixes, and `inferred 4/4` as plain text (INV-10)', async () => {
    await openJackpots([...pricedSet([8, 4, 4, 2]), ...pricedSet([1, 1, 1, 1], { id: 'b' })]);
    const cells = jackpotRows().map((row) => ['rank', 'type', 'modifiers', 'score', 'coherence', 'inferred'].map((cell) => cellOf(row, cell)));
    expect(cells).toEqual([
      ['1', 'Ruby', setNames().map((name) => textOf(name)).join(' · '), 'score 2.83 div', 'coherence 0.25', 'inferred 4/4'],
      ['2', 'Ruby', setNames('b').map((name) => textOf(name)).join(' · '), 'score 1.00 div', 'coherence 1.00', 'inferred 4/4'],
    ]);
    expect(all('[data-jackpot-row] [data-mark-slot]')).toHaveLength(2);
    expect(all('[data-jackpot-row] a')).toEqual([]);
  });

  it('prints a tiny ratio as below 0.01, never as 0.00', async () => {
    await openJackpots(pricedSet([1000, 1, 1, 1]));
    expect(cellOf(jackpotRows()[0], 'coherence')).toBe('coherence < 0.01');
  });

  it('opens on a click, and closes on a second one', async () => {
    await openRow(pricedSet([1, 1, 1, 1]));
    expect(find('[data-open-jackpot]')).toBeDefined();
    expect(jackpotRows()[0]?.style.boxShadow).toContain('inset');
    clickOn(jackpotRows()[0]);
    expect(find('[data-open-jackpot]')).toBeUndefined();
  });
});

describe('the worst mark of a closed row (PA-10, INV-18)', () => {
  it('counts each rough price, and leaves the slot of a row with four current prices empty', async () => {
    await openJackpots([...pricedSet([9, 9, 9, 9], { priceOptions: [undefined, OLD, THIN] }), ...pricedSet([1, 1, 1, 1], { id: 'b' })]);
    const [rough, current] = jackpotRows();
    expect(rough?.querySelector('[data-cell="score"] [data-row-mark="rough"] svg')).not.toBeNull();
    expect(current?.querySelector('[data-row-mark]')).toBeNull();
    expect(await markWords(rough)).toBe('rough · 2 of 4 prices are old or thin');
    // Above the mark: to its right the words would cover the coherence.
    expect(document.querySelector('[data-mark-tooltip]')?.parentElement?.style.top).toBe('-6px');
  });

  it.each([0, 1, 2, 3])('finds the one rough price at place %i', async (place) => {
    await openJackpots(pricedSet([1, 1, 1, 1], { priceOptions: Array.from({ length: 4 }, (_, index) => (index === place ? OLD : undefined)) }));
    expect(await markWords(jackpotRows()[0])).toBe('rough · 1 of 4 prices are old or thin');
  });

  it('ignores the unlisted triple of a scarce row, and counts out of three', async () => {
    await openScarce([...scarceSet(OLD), ...scarceSet({}, { id: 'b' })]);
    const marked = jackpotRows().filter((row) => row.querySelector('[data-row-mark]') !== null);
    expect(jackpotRows()).toHaveLength(2);
    expect(marked).toHaveLength(1);
    expect(marked[0]?.dataset['jackpotRow']).not.toContain('p1b');
    expect(await markWords(marked[0])).toBe('rough · 1 of 3 prices are old or thin');
  });
});

describe('the lift of each modifier', () => {
  it.each([0, 1, 2, 3])('warns beside the dead modifier alone, at place %i', async (place) => {
    const [a = 1, b = 1, c = 1, d = 1] = Array.from({ length: 4 }, (_, index) => (index === place ? 10 : 1));
    await openRow(pricedSet([a, b, c, d]));
    expect(texts('[data-lift-line] [data-cell="combination"]')).toEqual(setNames().map((name) => textOf(name)));
    expect(lifts()).toEqual([0, 1, 2, 3].map((index) => (index === place ? `lift 0.10${WARNING}` : 'lift 2.15')));
    const tones = all('[data-lift-line] [data-cell="lift"]').map(({ style }) => style.color);
    expect(tones).toEqual([0, 1, 2, 3].map((index) => rgb(index === place ? colors['trust-rough'] : colors.text)));
  });

  it.each([
    ['an ordinary set', [6, 5, 4, 3], ['lift 0.65', 'lift 0.83', 'lift 1.12', 'lift 1.64']],
    ['a lift on the bound', [1, 2, 1, 1], ['lift 1.26', 'lift 0.50', 'lift 1.26', 'lift 1.26']],
    ['a lift just below the bound', [1, 2.01, 1, 1], ['lift 1.26', `lift 0.50${WARNING}`, 'lift 1.26', 'lift 1.26']],
  ] as const)('prints %s', async (_name, prices, expected) => {
    await openRow(pricedSet([...prices]));
    expect(lifts()).toEqual(expected);
  });
});

describe('an open row', () => {
  it('shows the four triples with price, mark and words, then the lifts', async () => {
    await openRow(pricedSet([6, 5, 4, 3], { priceOptions: [undefined, undefined, OLD] }));
    const [p1, p2, s1, s2] = setNames().map((name) => textOf(name));
    expect(all('[data-constituent-line]').map((line) => ['combination', 'price', 'trust'].map((cell) => cellOf(line, cell)))).toEqual([
      [`${String(p2)} · ${String(s1)} · ${String(s2)}`, '6.00', ''],
      [`${String(p1)} · ${String(s1)} · ${String(s2)}`, '5.00', ''],
      [`${String(p1)} · ${String(p2)} · ${String(s2)}`, '4.00', 'rough · priced 5 days ago'],
      [`${String(p1)} · ${String(p2)} · ${String(s1)}`, '3.00', ''],
    ]);
    expect(all('[data-constituent-line] [data-line-mark="rough"] svg')).toHaveLength(1);
    const lines = all('[data-constituent-line], [data-lift-line]').map((line) => line.dataset['liftLine'] === undefined);
    expect(lines).toEqual([true, true, true, true, false, false, false, false]);
  });

  it('links a triple only to a search of the active league (AD-51, INV-21)', async () => {
    const search = [
      { lastSearchId: 'abc', lastSearchLeague: TEST_LEAGUE },
      { lastSearchId: 'old', lastSearchLeague: OLD_LEAGUE },
      { lastSearchLeague: TEST_LEAGUE },
      { lastSearchId: 'def', lastSearchLeague: TEST_LEAGUE },
    ];
    await openRow(pricedSet([1, 1, 1, 1], { search }));
    const root = `${TRADE_SEARCH_ROOT}/${encodeURIComponent(TEST_LEAGUE)}`;
    const links = all('[data-constituent-line]').map((line) => line.querySelector<HTMLAnchorElement>('[data-cell="trade-link"] a'));
    expect(links.map((link) => link?.href)).toEqual([`${root}/abc`, undefined, undefined, `${root}/def`]);
    expect(links[0]?.getAttribute('aria-label')).toBe(`Open the trade search for ${['p2', 's1', 's2'].map((name) => textOf(name)).join(' · ')} on Ruby`);
  });
});

describe('a scarce row (PA-11)', () => {
  it.each([['three current prices', {}], ['one old price', OLD]])('warns in full while closed and while open, with %s', async (_name, options) => {
    await openScarce([...scarceSet(options), ...pricedSet([1, 1, 1, 1], { id: 'b' })]);
    const [full, scarce] = jackpotRows();
    expect(find('[data-open-jackpot]')).toBeUndefined();
    expect(cellOf(scarce, 'inferred')).toBe(SCARCE);
    expect(cellOf(full, 'inferred')).toBe('inferred 4/4');
    // No cut: the text wraps in its column, which each row keeps.
    const cell = scarce?.querySelector<HTMLElement>('[data-cell="inferred"]');
    expect(cell?.querySelector('[data-cut]')).toBeNull();
    expect([cell?.style.overflow, cell?.style.whiteSpace]).toEqual(['', '']);
    expect(full?.style.gridTemplateColumns).toBe(scarce?.style.gridTemplateColumns);
    clickOn(scarce);
    expect(cellOf(jackpotRows()[1], 'inferred')).toBe(SCARCE);
  });

  it('prints `no listings` and no figure for the unlisted triple, and one sentence in place of the lifts (INV-8)', async () => {
    await openScarce(scarceSet());
    clickOn(jackpotRows()[0]);
    const lines = all('[data-constituent-line]');
    expect(lines.map((line) => cellOf(line, 'price'))).toEqual(['5.00', '—', '4.00', '3.00']);
    expect(cellOf(lines[1], 'trust')).toBe('pending · no listings');
    expect(texts('[data-no-lift]')).toEqual(['no lift: one triple has no listing']);
    expect(all('[data-lift-line]')).toEqual([]);
  });
});
