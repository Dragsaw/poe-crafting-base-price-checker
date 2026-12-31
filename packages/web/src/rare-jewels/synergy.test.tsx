import { afterEach, describe, expect, it } from 'vitest';

import { closePage, find } from '../mode/test-support';
import { flush } from '../test-support/dom';
import { hover } from '../test-support/hover';
import { blur, typeInto } from '../test-support/threshold-input';
import { all, around, cellOf, choose, clickOn, openMode, pick, pricedAt, published, statId, textOf, texts, triple, type Triple } from './test-support';

afterEach(() => {
  closePage();
  localStorage.clear();
});

async function openSynergy(triples: readonly Triple[]): Promise<void> {
  await openMode(triples);
  choose('view', 'synergy');
}

const rowsOf = (list: 'singles' | 'pairs'): HTMLElement[] => all(`[data-bounded-list="${list}"] [data-anchor-row]`);

function rowOf(list: 'singles' | 'pairs', ...names: readonly string[]): HTMLElement {
  const modifiers = names.map((name) => textOf(name)).join(' · ');
  const row = rowsOf(list).find((candidate) => cellOf(candidate, 'modifiers') === modifiers);
  if (row === undefined) {
    throw new Error(`no row ${modifiers}`);
  }
  return row;
}

const completions = (): string[] => texts('[data-completion-line] [data-cell="combination"]');

const figures = (row: HTMLElement): (string | undefined)[] => ['median', 'hit-rate', 'best'].map((cell) => cellOf(row, cell));

/** Types the threshold, as the player does. */
function threshold(value: string): void {
  const field = find('[data-threshold-figure] input') as HTMLInputElement;
  typeInto(field, value);
  blur(field);
}

describe('the figures (E05-REQ-06)', () => {
  it('puts the PRD anchor A first with its hit rate beside the median, and B first after one click', async () => {
    await openSynergy([...around('pA', 40, (index) => [8, 12][index] ?? 1), ...around('pB', 40, (index) => (index < 30 ? 5 : 1))]);
    threshold('2');
    expect(texts('[data-list-heading]')).toEqual(['Single modifiers', 'Pairs']);
    const [first] = rowsOf('singles');
    expect(first).toBe(rowOf('singles', 'pA'));
    expect(figures(rowOf('singles', 'pA'))).toEqual(['median 10.00 div', '2 of 40 qualify (5%)', 'best 12.00 div']);
    expect(first?.querySelector('[data-cell="median"] + [data-cell="hit-rate"]')).not.toBeNull();
    choose('order', 'count');
    expect(rowsOf('singles')[0]).toBe(rowOf('singles', 'pB'));
    expect(figures(rowOf('singles', 'pB'))).toEqual(['median 5.00 div', '30 of 40 qualify (75%)', 'best 5.00 div']);
  });

  it('prints state 58 for an anchor with no price, and for one with none that qualifies', async () => {
    await openSynergy([{ entry: triple(['p1', 'p2', 's1']) }, published(triple(['p3', 'p4', 's2']), pricedAt(0.1))]);
    expect(figures(rowOf('singles', 'p1'))).toEqual(['— no price yet', '— no price yet', '— no price yet']);
    expect(figures(rowOf('pairs', 'p3', 'p4'))).toEqual(['— none qualify', '0 of 1 qualify (0%)', '— none qualify']);
    const tones = [...rowOf('pairs', 'p3', 'p4').querySelectorAll<HTMLElement>('[data-cell="median"], [data-cell="hit-rate"]')].map(({ style }) => style.color);
    expect(new Set(tones).size).toBe(2);
  });

  it('gives one modifier on two jewel types two rows, each with its type', async () => {
    await openSynergy([
      published(triple(['p1', 'p2', 's1']), pricedAt(3)),
      published(triple(['p1', 'p3', 's1'], { jewelType: 'Emerald' }), pricedAt(5)),
    ]);
    const rows = rowsOf('singles').filter((row) => cellOf(row, 'modifiers') === textOf('p1'));
    expect(rows.map((row) => cellOf(row, 'type'))).toEqual(['Emerald', 'Ruby']);
  });

  it('prints the stat id of a stat without a catalogue text, also as a third modifier', async () => {
    await openSynergy([published(triple(['p1', 'p2', 'sx1']), pricedAt(3))]);
    expect(rowsOf('singles').map((row) => cellOf(row, 'modifiers'))).toContain(statId('sx1'));
    clickOn(rowOf('pairs', 'p1', 'p2'));
    expect(cellOf(find('[data-completions]'), 'combination')).toBe(statId('sx1'));
  });
});

const THIN = { listings: 1 };
const marked = (row: HTMLElement): string[] => [...row.querySelectorAll('[data-row-mark]')].map((mark) => mark.closest<HTMLElement>('[data-cell]')?.dataset['cell'] ?? '');

async function wordsOf(cell: string): Promise<string | undefined> {
  hover(rowOf('pairs', 'p1', 'p2').querySelector(`[data-cell="${cell}"] [data-row-mark]`));
  await flush();
  return document.querySelector('[data-mark-tooltip]')?.textContent;
}

describe('the marks beside best and the median (AD-49)', () => {
  it.each([
    { name: 'a rough best above a current price', first: THIN, second: {}, cells: ['median', 'best'] },
    { name: 'a rough price under a current best', first: {}, second: THIN, cells: ['median'] },
    { name: 'only current prices', first: {}, second: {}, cells: [] },
    { name: 'only rough prices', first: THIN, second: { days: 5 }, cells: ['median', 'best'] },
  ])('marks $cells for $name, and keeps both slots', async ({ first, second, cells }) => {
    await openSynergy([published(triple(['p1', 'p2', 's1']), pricedAt(9, first)), published(triple(['p1', 'p2', 's2']), pricedAt(4, second))]);
    const row = rowOf('pairs', 'p1', 'p2');
    expect(marked(row)).toEqual(cells);
    expect(row.querySelectorAll('[data-mark-slot]')).toHaveLength(2);
  });

  it('marks best alone when the price in the middle is current', async () => {
    const prices = [pricedAt(9, THIN), pricedAt(5), pricedAt(4, THIN)];
    await openSynergy(prices.map((price, index) => published(triple(['p1', 'p2', `s${String(index)}`]), price)));
    expect(marked(rowOf('pairs', 'p1', 'p2'))).toEqual(['best']);
  });

  it('marks every row of both lists with ◐ when every price is rough', async () => {
    await openSynergy([published(triple(['p1', 'p2', 's1']), pricedAt(9, THIN)), published(triple(['p1', 'p2', 's2']), pricedAt(4, THIN))]);
    const rows = [...rowsOf('singles'), ...rowsOf('pairs')];
    expect(rows).toHaveLength(9);
    for (const row of rows) {
      expect(marked(row)).toEqual(['median', 'best']);
      expect(row.querySelectorAll('[data-row-mark="rough"]')).toHaveLength(2);
    }
  });

  it('gives best the reason of its price', async () => {
    await openSynergy([published(triple(['p1', 'p2', 's1']), pricedAt(9, THIN)), published(triple(['p1', 'p2', 's2']), pricedAt(4, { days: 5 }))]);
    expect(await wordsOf('best')).toBe('rough · only 1 listing');
  });

  it('says what a marked median rests on', async () => {
    await openSynergy([published(triple(['p1', 'p2', 's1']), pricedAt(9, THIN))]);
    expect(await wordsOf('median')).toBe('rough · rests on an unreliable price');
    // Above the mark: to its right the words would cover the hit rate.
    expect(document.querySelector('[data-mark-tooltip]')?.parentElement?.style.top).toBe('-6px');
  });
});

describe('a rate near its ends', () => {
  const CASES: readonly (readonly [number, string])[] = [
    [1, '1 of 250 qualify (< 1%)'],
    [249, '249 of 250 qualify (99%)'],
    [250, '250 of 250 qualify (100%)'],
  ];
  it.each(CASES)('prints %i of 250 without a false 0% or 100%', async (count, words) => {
    await openSynergy(around('p1', 250, (index) => (index < count ? 5 : 0.1)));
    expect(cellOf(rowOf('singles', 'p1'), 'hit-rate')).toBe(words);
  });
});

describe('the frame of the lists', () => {
  it('numbers the rows of each list, and offers the order only here', async () => {
    await openMode(around('p1', 3, () => 1));
    expect(find('[data-order-options]')).toBeUndefined();
    choose('view', 'synergy');
    expect(find('[data-order-options]')?.textContent).toBe('Median priceTimes it qualifies');
    for (const list of ['singles', 'pairs'] as const) {
      expect(rowsOf(list).slice(0, 3).map((row) => cellOf(row, 'rank'))).toEqual(['1', '2', '3']);
    }
  });
});

describe('an open pair', () => {
  const PRICES: readonly (readonly [string, number, object?])[] = [['s1', 2], ['s2', 9, { listings: 1 }], ['s3', 4, { days: 5 }], ['s4', 6]];
  const triples = PRICES.map(([suffix, price, options]) => published(triple(['p1', 'p2', suffix]), pricedAt(price, options)));

  it('shows its three best third modifiers with price, mark, word and reason, and closes on a second click', async () => {
    await openSynergy(triples);
    const rule = rowOf('pairs', 'p1', 'p2').style.borderBottom;
    clickOn(rowOf('pairs', 'p1', 'p2'));
    const lines = all('[data-completions] [data-completion-line]');
    expect(rowOf('pairs', 'p1', 'p2').style.boxShadow).toContain('inset');
    expect(lines[0]?.querySelector<HTMLElement>('[data-cell="price"]')?.style.fontWeight).toBe('500');
    expect(lines.map((line) => ['combination', 'price', 'trust'].map((cell) => cellOf(line, cell)))).toEqual([
      [textOf('s2'), '9.00', 'rough · only 1 listing'],
      [textOf('s4'), '6.00', ''],
      [textOf('s3'), '4.00', 'rough · priced 5 days ago'],
    ]);
    expect(lines[0]?.querySelector('[data-line-mark="rough"] svg')).not.toBeNull();
    clickOn(rowOf('pairs', 'p1', 'p2'));
    expect(find('[data-completions]')).toBeUndefined();
    expect(rowOf('pairs', 'p1', 'p2').style.borderBottom).toBe(rule);
  });

  it('does not open a single modifier', async () => {
    await openSynergy(triples);
    clickOn(rowOf('singles', 'p1'));
    expect(find('[data-completions]')).toBeUndefined();
    expect(rowOf('singles', 'p1').className).toBe('');
  });

  it('shows state 58 without a third modifier that qualifies', async () => {
    await openSynergy([{ entry: triple(['p1', 'p2', 's1']) }, published(triple(['p3', 'p4', 's2']), pricedAt(0.1))]);
    clickOn(rowOf('pairs', 'p1', 'p2'));
    clickOn(rowOf('pairs', 'p3', 'p4'));
    expect(texts('[data-completions]').toSorted((a, b) => a.localeCompare(b))).toEqual(['— no price yet', '— none qualify']);
  });

  it('stays open through a filter change, with the third modifiers that still qualify', async () => {
    const qualifying = published(triple(['p1', 'p2', 's5']), pricedAt(1));
    await openSynergy([qualifying, ...triples.slice(1, 3)]);
    clickOn(rowOf('pairs', 'p1', 'p2'));
    expect(completions()).toEqual([textOf('s2'), textOf('s3'), textOf('s5')]);
    threshold('1.5');
    expect(completions()).toEqual([textOf('s2'), textOf('s3')]);
  });

  it('is open again when a filter that hid it goes', async () => {
    await openSynergy(triples);
    clickOn(rowOf('pairs', 'p1', 'p2'));
    pick('modifiers', statId('s1'));
    expect(find('[data-completions]')).toBeUndefined();
    pick('modifiers', statId('s1'));
    expect(find('[data-completions]')).toBeDefined();
  });
});

describe('the row limit (PA-6)', () => {
  it.each(['singles', 'pairs'] as const)('shows 20 rows of %s, then all, then 20, and grows no other list', async (name) => {
    await openSynergy(around('p1', 45, () => 1));
    const other = name === 'singles' ? 'pairs' : 'singles';
    expect(rowsOf(name)).toHaveLength(20);
    clickOn(find(`[data-expand-affordance="${name}"]`));
    expect(rowsOf(name).length).toBeGreaterThan(45);
    expect(rowsOf(other)).toHaveLength(20);
    clickOn(find(`[data-expand-affordance="${name}"]`));
    expect(rowsOf(name)).toHaveLength(20);
  });

  it('closes a list again that falls to 20 rows or fewer', async () => {
    await openSynergy(around('p1', 45, () => 1));
    clickOn(find('[data-expand-affordance="singles"]'));
    pick('modifiers', statId('p1'));
    expect(rowsOf('singles')).toHaveLength(1);
    pick('modifiers', statId('p1'));
    expect(rowsOf('singles')).toHaveLength(20);
  });
});
