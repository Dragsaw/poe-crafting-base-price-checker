import { afterEach, describe, expect, it } from 'vitest';

import { COLLAPSE_COPY, expandCopy } from '../list/RankedList';
import { TRADE_SEARCH_ROOT } from '../list/trade-link';
import { click, closePage, find } from '../mode/test-support';
import { TEST_LEAGUE } from '../test-support/artifact-server';
import { hover, leave } from '../test-support/hover';
import { all, around, cellOf, clickOn, OLD_LEAGUE, openMode, pricedAt, published, statId, textOf, texts, triple, type Triple } from './test-support';

afterEach(closePage);

const linksIn = (selector: string): (string | undefined)[] => all(selector).map((row) => row.querySelector<HTMLAnchorElement>('[data-cell="trade-link"] a')?.href);

const openGroup = (): void => {
  click('[data-show-more="without-price"]');
};

describe('the rows', () => {
  it('prints the rows of three jewel types in the order of core, with each column (E05-REQ-05)', async () => {
    await openMode([
      published(triple(['p1', 'p2', 's1']), pricedAt(1)),
      published(triple(['p1', 's1', 's2'], { jewelType: 'Emerald', archetypeTags: ['bow', 'trap'] }), pricedAt(12.5)),
      published(triple(['p3', 'p4', 's3'], { jewelType: 'Sapphire' }), pricedAt(3)),
    ]);
    const rows = all('[data-triple-row]');
    const cells = rows.map((row) => ['rank', 'type', 'modifiers', 'split', 'archetypes', 'price'].map((cell) => cellOf(row, cell)));
    expect(cells).toEqual([
      ['1', 'Emerald', [textOf('p1'), textOf('s1'), textOf('s2')].join(' · '), '1 prefix, 2 suffixes', 'Name of bow · Name of trap', '12.50'],
      ['2', 'Sapphire', [textOf('p3'), textOf('p4'), textOf('s3')].join(' · '), '2 prefixes, 1 suffix', 'Name of Sapphire-main', '3.00'],
      ['3', 'Ruby', [textOf('p1'), textOf('p2'), textOf('s1')].join(' · '), '2 prefixes, 1 suffix', 'Name of Ruby-main', '1.00'],
    ]);
    expect(texts('[data-column-header] > div')).toEqual(['#', 'Jewel Type', 'Modifiers', '', 'Archetypes', 'Price (Divine)', '']);
  });

  it('makes the first five ranks stand out, and no other', async () => {
    await openMode(around('p1', 6, (index) => 9 - index));
    const weights = all('[data-triple-row]').map((row) => ['[data-cell="rank"]', '[data-cell="type"]', '[data-price]'].map((cell) => row.querySelector<HTMLElement>(cell)?.style.fontWeight));
    expect(weights.slice(0, 5)).toEqual(Array.from({ length: 5 }, () => ['600', '600', '650']));
    expect(weights[5]).toEqual(['400', '500', '400']);
  });

  it('does not open a row, and gives it no hover tone', async () => {
    await openMode([published(triple(['p1', 'p2', 's1']), pricedAt(1))]);
    const row = find('[data-triple-row]');
    const before = all('[data-frame] *').length;
    clickOn(row);
    expect(all('[data-frame] *')).toHaveLength(before);
    expect(row?.className).toBe('');
  });

  it('prints the stat id of a stat without a catalogue text', async () => {
    await openMode([published(triple(['px1', 'p2', 's1']), pricedAt(1))]);
    expect(find('[data-triple-row] [data-verbatim]')?.textContent).toBe(statId('px1'));
  });

  it('opens the full text of a cut cell on hover, and of no other', async () => {
    await openMode([published(triple(['p1', 'p2', 's1']), pricedAt(1))]);
    const cell = find('[data-triple-row] [data-cut="modifiers"]');
    hover(cell);
    expect(document.querySelector('[data-full-text]')).toBeNull();
    leave(cell);
    Object.defineProperty(cell, 'scrollHeight', { value: 45 });
    hover(cell);
    expect(document.querySelector('[data-full-text="modifiers"]')?.textContent).toBe([textOf('p1'), textOf('p2'), textOf('s1')].join(' · '));
    leave(cell);
    expect(document.querySelector('[data-full-text]')).toBeNull();
  });
});

describe('the trust of a price (INV-18)', () => {
  it.each([
    ['old', { days: 5 }, 'rough · priced 5 days ago'],
    ['thin', { listings: 1 }, 'rough · only 1 listing'],
  ])('marks a price that is %s, with its reason on hover', async (_fault, options, words) => {
    await openMode([published(triple(['p1', 'p2', 's1']), pricedAt(1, options)), published(triple(['p1', 'p3', 's1']), pricedAt(9))]);
    const [current, rough] = all('[data-triple-row]');
    expect(current?.querySelector('[data-row-mark]')).toBeNull();
    const mark = rough?.querySelector('[data-row-mark="rough"]');
    expect(mark?.querySelector('svg')).not.toBeNull();
    hover(mark);
    expect(document.querySelector('[data-mark-tooltip]')?.textContent).toBe(words);
  });
});

describe('the group without a price', () => {
  const kept: readonly Triple[] = [
    published(triple(['p1', 'p2', 's1']), pricedAt(1)),
    published(triple(['p1', 'p2', 's2']), { state: 'unresolvable' }),
    { entry: triple(['p1', 'p2', 's3']) },
    published(triple(['p1', 'p2', 's4']), pricedAt(7, { league: OLD_LEAGUE })),
    published(triple(['p1', 'p2', 's5']), { state: 'no-listings' }),
  ];

  it('is closed at first, and opens with the mark, word and reason of each, and no figure (INV-8, INV-19)', async () => {
    await openMode([...kept, { entry: triple(['p1', 'p2', 's6'], { status: 'pruned', prunedReason: 'no market' }) }]);
    expect(find('[data-show-more="without-price"]')?.textContent).toBe('+ 4 without a price');
    expect(all('[data-unpriced-row]')).toEqual([]);
    openGroup();
    expect(find('[data-show-more="without-price"]')?.textContent).toBe('− 4 without a price');
    const rows = all('[data-unpriced-row]');
    expect(rows.map((row) => cellOf(row, 'trust'))).toEqual([
      'pending · no listings',
      'pending · not checked yet',
      'pending · price from last league',
      'broken · gone after a patch',
    ]);
    expect(rows.every((row) => row.querySelector('[data-line-mark] svg') !== null)).toBe(true);
    expect(cellOf(rows[0], 'type')).toBe('Ruby');
    expect(cellOf(rows[0], 'split')).toBe('2 prefixes, 1 suffix');
    const group = find('[data-no-price-group]')?.textContent ?? '';
    expect(group).not.toMatch(/\d\.\d\d/);
    expect(group).not.toContain('—');
    expect(find('[data-frame]')?.textContent).not.toContain(textOf('s6'));
    openGroup();
    expect(all('[data-unpriced-row]')).toEqual([]);
  });

  it('does not show when every triple has a price', async () => {
    await openMode([published(triple(['p1', 'p2', 's1']), pricedAt(1))]);
    expect(find('[data-no-price-group]')).toBeUndefined();
  });
});

describe('the trade link (AD-51, INV-21)', () => {
  const searches = [
    { lastSearchId: 'abc', lastSearchLeague: TEST_LEAGUE },
    { lastSearchId: 'old', lastSearchLeague: OLD_LEAGUE },
    { lastSearchId: 'none' },
    { lastSearchLeague: TEST_LEAGUE },
  ];
  const href = `${TRADE_SEARCH_ROOT}/${encodeURIComponent(TEST_LEAGUE)}/abc`;

  it('shows only for a search of the active league, on a row with a price', async () => {
    await openMode(searches.map((search, index) => published(triple(['p1', 'p2', `s${String(index)}`]), pricedAt(9 - index), search)));
    expect(linksIn('[data-triple-row]')).toEqual([href, undefined, undefined, undefined]);
    const link = find('[data-triple-row] a');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('aria-label')).toBe(`Open the trade search for ${[textOf('p1'), textOf('p2'), textOf('s0')].join(' · ')} on Ruby`);
  });

  it('shows only for a search of the active league, in the group without a price', async () => {
    await openMode(searches.map((search, index) => published(triple(['p1', 'p2', `s${String(index)}`]), { state: 'unresolvable' }, search)));
    openGroup();
    expect(linksIn('[data-unpriced-row]')).toEqual([href, undefined, undefined, undefined]);
  });
});

describe('the row limit (PA-6)', () => {
  it.each([
    ['the leaderboard', 'leaderboard', '[data-triple-row]', around('p1', 45, (index) => index + 1)],
    ['the group', 'without-price', '[data-unpriced-row]', around('p1', 45, () => 1).map(({ entry }) => ({ entry }))],
  ])('shows 20 of 45 rows of %s, then all, then 20', async (_list, name, selector, triples) => {
    await openMode(triples);
    if (name === 'without-price') {
      openGroup();
    }
    const control = (): HTMLElement | undefined => find(`[data-expand-affordance="${name}"]`);
    expect(all(selector)).toHaveLength(20);
    expect(control()?.textContent).toBe(expandCopy(25));
    clickOn(control());
    expect(all(selector)).toHaveLength(45);
    expect(control()?.textContent).toBe(COLLAPSE_COPY);
    clickOn(control());
    expect(all(selector)).toHaveLength(20);
  });
});
