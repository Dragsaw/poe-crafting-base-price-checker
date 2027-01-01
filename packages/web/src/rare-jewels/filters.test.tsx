import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { THRESHOLD_STORAGE_KEY } from '../threshold/threshold-storage';
import { click, closePage, find, selectMode } from '../mode/test-support';
import { settleTo } from '../test-support/dom';
import { hover } from '../test-support/hover';
import { blur, typeInto } from '../test-support/threshold-input';
import { answerChances, buyOf, rowsOf, thresholdHeading } from './craft/craft-test-support';
import { modifierGroups, RARE_JEWELS_THRESHOLD, searched } from './mode-filters';
import { stubWorker } from './stash-search/stash-test-support';
import { all, cellOf, choose, openMode, pick, pricedAt, published, statId, textOf, texts, triple, type Triple } from './test-support';

const KEY = 'poe-cbpc.rareJewels.payoutThreshold';

beforeEach(() => {
  localStorage.clear();
  stubWorker();
});

afterEach(() => {
  closePage();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const TRIPLES: readonly Triple[] = [
  published(triple(['p1', 'p2', 's1'], { archetypeTags: ['sword'] }), pricedAt(9)),
  published(triple(['p1', 'p2', 's2'], { archetypeTags: ['mace'] }), pricedAt(8)),
  published(triple(['p1', 'p2', 's3'], { archetypeTags: ['totem'] }), pricedAt(7)),
  published(triple(['p1', 'p3', 's1'], { archetypeTags: ['sword'] }), pricedAt(6)),
  published(triple(['p1', 'p9', 's9'], { jewelType: 'Emerald', archetypeTags: ['bow'] }), pricedAt(1.5)),
];

const prices = (): (string | undefined)[] => all('[data-triple-row]').map((row) => cellOf(row, 'price'));
const input = (): HTMLInputElement => find('[data-threshold-figure] input') as HTMLInputElement;
const thumb = (): HTMLElement | undefined => find('[role="slider"]');
const button = (name: string): string | undefined => find(`[data-picker-button="${name}"]`)?.textContent;

function press(key: string): void {
  act(() => {
    thumb()?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });
}

function typeThreshold(text: string): void {
  typeInto(input(), text);
  blur(input());
}

describe('the filters (E05-REQ-12, PA-6)', () => {
  it('matches any archetype and both modifiers, in both views, and keeps its values between them', async () => {
    await openMode(TRIPLES);
    pick('archetype', 'sword', 'mace');
    expect(prices()).toEqual(['9.00', '8.00', '6.00']);
    pick('modifiers', statId('p1'), statId('s1'));
    expect(prices()).toEqual(['9.00', '6.00']);
    choose('view', 'craft');
    answerChances();
    expect(rowsOf().map((row) => buyOf(row))).toEqual([`${textOf('p1')} + ${textOf('s1')}`]);
    const pair = [textOf('p1'), textOf('s1')].join(' · ');
    expect([button('archetype'), button('modifiers')]).toEqual(['Archetype (2)Name of sword · Name of mace', `Modifiers (2)${pair}`]);
    choose('view', 'leaderboard');
    expect(prices()).toEqual(['9.00', '6.00']);
  });

  it.each([
    { name: 'archetype', id: 'sword', cleared: 'Archetypeany', other: 'modifiers', kept: statId('p1') },
    { name: 'modifiers', id: statId('p2'), cleared: 'Modifiersany', other: 'archetype', kept: 'sword' },
  ] as const)('clears a choice of the $name picker with one click, and no other choice', async ({ name, id, cleared, other, kept }) => {
    await openMode(TRIPLES);
    pick(other, kept);
    const before = prices().length;
    const otherText = button(other);
    pick(name, id);
    expect(prices().length).toBeLessThan(before);
    click('[data-show-more="clear"]');
    expect(prices()).toHaveLength(before);
    expect(button(name)).toBe(cleared);
    expect(button(other)).toBe(otherText);
    expect(all('[data-option]').some((option) => (option as HTMLInputElement).checked)).toBe(false);
  });

  it('opens one panel at a time, limited to the Jewel Type, and stands the archetypes under their type', async () => {
    await openMode(TRIPLES);
    pick('archetype');
    expect(texts('[data-picker-group] > div')).toEqual(['Ruby', 'Emerald']);
    pick('modifiers');
    expect(all('[data-picker-panel]')).toHaveLength(1);
    choose('jewel-type', 'Emerald');
    expect(texts('[data-picker-group] label')).toEqual([textOf('p1'), textOf('p9'), textOf('s9')]);
    pick('archetype');
    expect(texts('[data-picker-panel] label')).toEqual(['Name of bow']);
    click('[data-picker-button="archetype"]');
    expect(find('[data-picker-panel]')).toBeUndefined();
  });

  it('offers no modifier that only a pruned triple has (INV-19)', async () => {
    await openMode([...TRIPLES, { entry: triple(['p1', 'p2', 's7'], { archetypeTags: ['sword'], status: 'pruned', prunedReason: 'no market' }) }]);
    pick('modifiers');
    expect(find(`[data-option="${statId('s7')}"]`)).toBeUndefined();
  });

  it('drops the choices that a new Jewel Type does not have', async () => {
    await openMode(TRIPLES);
    pick('archetype', 'sword');
    pick('modifiers', statId('p1'), statId('p2'));
    choose('jewel-type', 'Emerald');
    expect([button('archetype'), button('modifiers')]).toEqual(['Archetypeany', `Modifiers (1)${textOf('p1')}`]);
    expect(prices()).toEqual(['1.50']);
  });

  it('keeps an Archetype through its own Jewel Type and back', async () => {
    await openMode(TRIPLES);
    pick('archetype', 'sword');
    for (const type of ['Ruby', 'All']) {
      choose('jewel-type', type);
      expect(button('archetype')).toBe('Archetype (1)Name of sword');
      expect(prices()).toEqual(['9.00', '6.00']);
    }
  });

  it('clears two choices of one picker, one of them hidden by the search', async () => {
    await openMode(TRIPLES);
    pick('modifiers');
    expect(find('[data-show-more="clear"]')).toBeUndefined();
    pick('modifiers', statId('p1'), statId('p2'));
    typeInto(find('[data-picker-search]') as HTMLInputElement, 'p1');
    expect(find('[data-show-more="clear"]')?.textContent).toBe('clear choices');
    click('[data-show-more="clear"]');
    expect(button('modifiers')).toBe('Modifiersany');
  });

  it('offers a stat without a catalogue text by its id', async () => {
    await openMode([published(triple(['px1', 'p2', 's1']), pricedAt(1))]);
    pick('modifiers', statId('px1'));
    expect(texts('[data-picker-panel] label')).toContain(statId('px1'));
    expect(button('modifiers')).toBe(`Modifiers (1)${statId('px1')}`);
  });

  it('goes back to every type with All', async () => {
    await openMode(TRIPLES);
    choose('jewel-type', 'Emerald');
    expect(prices()).toEqual(['1.50']);
    choose('jewel-type', 'All');
    expect(prices()).toHaveLength(5);
    pick('archetype');
    expect(texts('[data-picker-group] > div')).toEqual(['Ruby', 'Emerald']);
  });

  it('brings a panel into view, and shows a cut name list in full on hover', async () => {
    await openMode(TRIPLES);
    const scrollTo = vi.spyOn(globalThis, 'scrollTo').mockImplementation(() => {});
    vi.spyOn(globalThis, 'scrollY', 'get').mockReturnValue(600);
    vi.spyOn(globalThis, 'scrollX', 'get').mockReturnValue(400);
    pick('archetype', 'sword', 'mace');
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith(400, 0);
    const names = find('[data-picker-button="archetype"] [data-cut]');
    Object.defineProperty(names, 'scrollHeight', { value: 30 });
    hover(names);
    expect(document.querySelector('[data-full-text="archetype"]')?.textContent).toBe('Name of sword · Name of mace');
  });

  it('starts every control over on a reload, except the threshold', async () => {
    await openMode(TRIPLES);
    choose('jewel-type', 'Ruby');
    pick('archetype', 'sword');
    pick('modifiers', statId('p1'));
    choose('view', 'craft');
    choose('craft-list', 'singles');
    typeThreshold('1');
    await openMode(TRIPLES);
    expect(find('[data-view-options] [aria-current]')?.textContent).toBe('Leaderboard');
    expect(find('[data-jewel-type-options] [aria-current]')?.textContent).toBe('All');
    expect([button('archetype'), button('modifiers')]).toEqual(['Archetypeany', 'Modifiersany']);
    expect(find('[data-picker-panel]')).toBeUndefined();
    expect(input().value).toBe('1.00');
    choose('view', 'craft');
    expect(find('[data-craft-list-options] [aria-current]')?.textContent).toBe('Pairs');
  });
});

const options = (): string[] => texts('[data-picker-panel] label:has([data-option])');
const search = (text: string): void => {
  typeInto(find('[data-picker-search]') as HTMLInputElement, text);
};

describe('the search of the modifier picker', () => {
  it('keeps the modifiers that hold each typed word, in any order and case', async () => {
    await openMode(TRIPLES);
    pick('modifiers');
    const every = options();
    search(' P1  incr');
    expect(options()).toEqual([textOf('p1')]);
    search('p1 p2');
    expect(options()).toEqual([]);
    expect(find('[data-picker-empty]')?.textContent).toBe('No modifier has these words.');
    search('');
    expect(options()).toEqual(every);
    expect(find('[data-picker-empty]')).toBeUndefined();
  });

  it.each(['#% to increased p1', '12% to increased p1', '+ p1 (10-15)%'])('finds the words of the game and the trade site: %s', async (text) => {
    await openMode(TRIPLES);
    pick('modifiers');
    search(text);
    expect(options()).toEqual([textOf('p1')]);
    expect(find('[data-picker-empty]')).toBeUndefined();
  });

  it('finds a word that only the trade text has, and takes a lone value for no word', () => {
    const entry = triple(['p1', 'p2', 's1']);
    const groups = modifierGroups({ archetypes: [], entries: [entry] }, undefined, new Map([[statId('p1'), 'Maximum Life']]), new Map([[statId('p1'), '#% to Maximum Life']]));
    expect(searched(groups, 'to maximum life').flatMap((group) => group.options.map(({ text }) => text))).toEqual(['Maximum Life']);
    expect(searched(groups, statId('p2')).flatMap((group) => group.options.map(({ id }) => id))).toEqual([statId('p2')]);
    expect(searched(groups, '12% #').flatMap((group) => group.options)).toHaveLength(3);
  });

  it('keeps the typed words through a choice and a change of the Jewel Type', async () => {
    await openMode(TRIPLES);
    pick('modifiers');
    expect(find('label:has([data-picker-search])')?.textContent).toBe('Find');
    search('p1');
    pick('modifiers', statId('p1'));
    choose('jewel-type', 'Emerald');
    expect((find('[data-picker-search]') as HTMLInputElement).value).toBe('p1');
    expect(options()).toEqual([textOf('p1')]);
  });

  it('lists the modifiers by the printed name, not by the id', async () => {
    await openMode([published(triple(['p1', 'px2', 's1']), pricedAt(1))]);
    pick('modifiers');
    expect(options()).toEqual([statId('px2'), textOf('p1'), textOf('s1')]);
  });

  it('says nothing about words under a Jewel Type without an archetype', async () => {
    await openMode(TRIPLES);
    choose('jewel-type', 'Sapphire');
    pick('archetype');
    expect(options()).toEqual([]);
    expect(find('[data-picker-empty]')).toBeUndefined();
  });

  it('changes no choice when it hides one, and starts over when the panel opens again', async () => {
    await openMode(TRIPLES);
    pick('modifiers', statId('p1'), statId('p2'));
    const chosen = [prices(), button('modifiers')];
    search('s1');
    expect(options()).toEqual([textOf('s1')]);
    expect([prices(), button('modifiers')]).toEqual(chosen);
    pick('archetype');
    expect(find('[data-picker-search]')).toBeUndefined();
    expect(options()).toHaveLength(4);
    pick('modifiers');
    expect((find('[data-picker-search]') as HTMLInputElement).value).toBe('');
    expect(options().length).toBeGreaterThan(1);
  });
});

describe('the threshold of the mode', () => {
  it('keeps its own value over a reload, and leaves that of Crafting Bases alone (INV-15)', async () => {
    expect(RARE_JEWELS_THRESHOLD.key).toBe(KEY);
    localStorage.setItem(THRESHOLD_STORAGE_KEY, '3');
    await openMode(TRIPLES);
    expect(input().value).toBe('0.25');
    typeThreshold('1.2');
    expect([localStorage.getItem(KEY), localStorage.getItem(THRESHOLD_STORAGE_KEY)]).toEqual(['1.2', '3']);
    await openMode(TRIPLES);
    expect(input().value).toBe('1.20');
    selectMode('crafting-bases');
    await settleTo('ready');
    expect(input().value).toBe('3.00');
    expect(thumb()?.getAttribute('aria-valuemax')).toBe('3');
  });

  it('ends at 2 Divine on the slider and in the typed figure, and the views use 2 (E05-REQ-12)', async () => {
    await openMode(TRIPLES);
    expect(prices()).toHaveLength(5);
    expect(thumb()?.getAttribute('aria-valuemax')).toBe('2');
    press('End');
    press('ArrowRight');
    expect(input().value).toBe('2.00');
    expect(prices()).toHaveLength(4);
    typeThreshold('1');
    expect(prices()).toHaveLength(5);
    typeThreshold('2.5');
    expect(input().value).toBe('2.00');
    expect(prices()).toHaveLength(4);
    choose('view', 'craft');
    answerChances();
    expect(thresholdHeading()).toBe('2.00 div or more');
  });

  it.each([['2', '2.00'], ['2.5', '0.25'], ['abc', '0.25']])('reads the stored value %s as %s', async (stored, shown) => {
    localStorage.setItem(KEY, stored);
    await openMode(TRIPLES);
    expect(input().value).toBe(shown);
  });

  it('gives the default when the storage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    await openMode(TRIPLES);
    expect(input().value).toBe('0.25');
  });
});
