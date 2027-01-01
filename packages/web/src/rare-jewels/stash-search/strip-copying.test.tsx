import type { RareJewelType } from '@poe/contracts';
import { craftChances, stashSearches, type JewelPool, type StashSearchTriple } from '@poe/core';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { find } from '../../mode/test-support';
import { COPIED_MS } from '../../shared/copied';
import { mount, rerender, unmount } from '../../test-support/dom';
import { hover, leave } from '../../test-support/hover';
import { buildRequest, type JewelPools } from './build-request';
import poolFile from './jewel-pools.json';
import { COPY_REFUSED, COVERAGE_HINT } from './stash-search-copy';
import { button, coverage, plainAnswer, press, refusedField, SOME_TRIPLES, stubClipboard, stubWorker, worker } from './stash-test-support';
import { StashSearchStrip } from './StashSearchStrip';

const written: string[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  written.length = 0;
  stubWorker();
  stubClipboard((text) => {
    written.push(text);
    return Promise.resolve();
  });
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const strip = (threshold: number, triples = SOME_TRIPLES) => <StashSearchStrip triples={triples} threshold={threshold} />;

function open(): void {
  mount(strip(1));
  worker().answerAll(plainAnswer);
}

function pass(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

const refuse = (): void => {
  stubClipboard(() => Promise.reject(new Error('refused')));
};

describe('a copy (E06-REQ-06)', () => {
  it('writes the text of the button, which reads Copied for 2 s and then its name', async () => {
    open();
    const emerald = button('good', 'Emerald');
    expect(emerald.ariaLabel).toBe('Copy the search for good Emerald jewels');
    await press(emerald);
    expect(button('jackpot', 'Emerald').textContent).toBe('Emerald');
    expect(written).toEqual(['Emerald good 1']);
    expect([emerald.textContent, emerald.hasAttribute('aria-label')]).toEqual(['Copied', false]);
    pass(COPIED_MS - 1);
    expect(emerald.textContent).toBe('Copied');
    pass(1);
    expect([emerald.textContent, emerald.ariaLabel]).toEqual(['Emerald', 'Copy the search for good Emerald jewels']);
    expect(coverage()).toMatch(/^Emerald Good: /);
    act(() => {
      button('jackpot', 'Ruby').focus();
    });
    expect(coverage()).toMatch(/^Ruby Jackpot: /);
  });

  it('marks only the last of two buttons, for 2 s after its own click', async () => {
    open();
    await press(button('jackpot', 'Ruby'));
    pass(1500);
    await press(button('jackpot', 'Sapphire'));
    expect([button('jackpot', 'Ruby').textContent, button('jackpot', 'Sapphire').textContent]).toEqual(['Ruby', 'Copied']);
    pass(1500);
    expect(button('jackpot', 'Sapphire').textContent).toBe('Copied');
    pass(500);
    expect(button('jackpot', 'Sapphire').textContent).toBe('Sapphire');
  });

  it('ignores an earlier copy that settles after a later one', async () => {
    open();
    const first = Promise.withResolvers<undefined>();
    stubClipboard(() => first.promise);
    await press(button('jackpot', 'Ruby'));
    stubClipboard(() => Promise.resolve());
    await press(button('good', 'Ruby'));
    await act(async () => {
      first.reject(new Error('late'));
      await Promise.resolve();
    });
    expect(button('good', 'Ruby').textContent).toBe('Copied');
    expect(refusedField()).toBeUndefined();
  });

  it('never copies an old Good text: the button is off until the new text is there', async () => {
    open();
    await press(button('good', 'Ruby'));
    rerender(strip(2));
    await press(button('good', 'Ruby'));
    expect(written).toEqual(['Ruby good 1']);
    expect(button('good', 'Ruby').textContent).toBe('Ruby');
    expect(coverage()).toBe(COVERAGE_HINT);
    worker().answerAll(plainAnswer);
    expect(button('good', 'Ruby').textContent).toBe('Ruby');
    // The clipboard holds the text of 1 div, so no line may describe the one of 2 div as copied.
    expect(coverage()).toBe(COVERAGE_HINT);
    await press(button('good', 'Ruby'));
    expect(written).toEqual(['Ruby good 1', 'Ruby good 2']);
  });
});

describe('the coverage line after a copy', () => {
  it('speaks of the copied button until the pointer moves to another one', async () => {
    open();
    hover(button('good', 'Emerald'));
    await press(button('good', 'Ruby'));
    expect(coverage()).toMatch(/^Ruby Good: /);
    leave(button('good', 'Emerald'));
    expect(coverage()).toMatch(/^Ruby Good: /);
    hover(button('jackpot', 'Sapphire'));
    expect(coverage()).toMatch(/^Sapphire Jackpot: /);
  });

  it('does not come back for a new text after a refused copy', async () => {
    open();
    refuse();
    await press(button('good', 'Ruby'));
    expect(coverage()).toMatch(/^Ruby Good: /);
    rerender(strip(2));
    worker().answerAll(plainAnswer);
    expect(coverage()).toBe(COVERAGE_HINT);
  });
});

describe('a refused copy (E06-REQ-08)', () => {
  it.each([
    ['the browser refuses', refuse],
    ['no clipboard exists', () => {
      stubClipboard(undefined);
    }],
  ])('shows the text in a read-only field, selected, when %s', async (_cause, prepare) => {
    open();
    prepare();
    await press(button('jackpot', 'Emerald'));
    const field = refusedField();
    expect(find('[data-stash-refused]')?.textContent).toContain(COPY_REFUSED);
    expect([field?.value, field?.readOnly, field?.selectionStart, field?.selectionEnd]).toEqual(['Emerald jackpot', true, 0, 'Emerald jackpot'.length]);
    expect(document.activeElement).toBe(field);
    expect(button('jackpot', 'Emerald').textContent).toBe('Emerald');
    pass(COPIED_MS * 2);
    expect(refusedField()).toBeDefined();
  });

  it('selects the text of each refused copy, also after another one', async () => {
    open();
    refuse();
    for (const jewelType of ['Emerald', 'Ruby', 'Ruby'] as const) {
      button('jackpot', jewelType).focus();
      // eslint-disable-next-line no-await-in-loop -- sequential on purpose: each refusal follows the one before
      await press(button('jackpot', jewelType));
      const field = refusedField();
      const text = `${jewelType} jackpot`;
      expect([field?.value, field?.selectionStart, field?.selectionEnd]).toEqual([text, 0, text.length]);
      expect(document.activeElement).toBe(field);
    }
  });

  it('keeps the field when the 2 s of an earlier good copy end', async () => {
    open();
    await press(button('jackpot', 'Emerald'));
    refuse();
    await press(button('jackpot', 'Ruby'));
    pass(COPIED_MS);
    expect(refusedField()?.value).toBe('Ruby jackpot');
  });

  it('shows nothing when the refusal comes after the text went, also when the text returns', async () => {
    open();
    const pending = Promise.withResolvers<undefined>();
    stubClipboard(() => pending.promise);
    await press(button('good', 'Ruby'));
    rerender(strip(2));
    await act(async () => {
      pending.reject(new Error('late'));
      await Promise.resolve();
    });
    rerender(strip(1));
    expect(button('good', 'Ruby').disabled).toBe(false);
    expect(refusedField()).toBeUndefined();
  });

  it('drops the field after a good copy', async () => {
    open();
    refuse();
    await press(button('jackpot', 'Emerald'));
    stubClipboard(() => Promise.resolve());
    await press(button('jackpot', 'Ruby'));
    expect(refusedField()).toBeUndefined();
  });

  it('drops a Good text with a new threshold, and does not bring it back with the old one', async () => {
    open();
    refuse();
    await press(button('good', 'Ruby'));
    expect(refusedField()?.value).toBe('Ruby good 1');
    rerender(strip(2));
    expect(refusedField()).toBeUndefined();
    rerender(strip(1));
    expect(button('good', 'Ruby').disabled).toBe(false);
    expect(refusedField()).toBeUndefined();
  });

  it('keeps a Jackpot text while the threshold changes', async () => {
    open();
    refuse();
    await press(button('jackpot', 'Ruby'));
    rerender(strip(2));
    worker().answerAll(plainAnswer);
    expect(refusedField()?.value).toBe('Ruby jackpot');
  });
});

const modifier = (slot: 'prefix' | 'suffix', name: string, word: string): JewelPool['modifiers'][number] => ({
  slot,
  statId: `explicit.stat_${name}`,
  affixName: name,
  wordings: [`10(5-15)% increased ${word}`],
});

/** INVENTED and small, so that an update of the live data cannot change what these tests expect. */
function smallPool(jewelType: RareJewelType): JewelPool {
  return {
    jewelType,
    modifiers: [modifier('prefix', 'Brawny', 'Yodelling'), modifier('prefix', 'Chilly', 'Whittling'), modifier('prefix', 'Dusky', 'Juggling'), modifier('suffix', 'of Quartz', 'Knitting')],
    excludedPairs: [],
  };
}

const POOLS: JewelPools = { Ruby: smallPool('Ruby'), Emerald: smallPool('Emerald'), Sapphire: smallPool('Sapphire') };

/** Three triples of the first prefixes and the first suffix. */
function triplesOf({ modifiers }: JewelPool): readonly StashSearchTriple[] {
  const ofSlot = (slot: string): string[] => modifiers.filter((each) => each.slot === slot).map(({ statId }) => statId);
  const [[a = '', b = '', c = ''], [s = '']] = [ofSlot('prefix'), ofSlot('suffix')];
  return [
    { entryKey: 'dear', statIds: [a, b, s], priceDivine: 12 },
    { entryKey: 'cheap', statIds: [a, c, s], priceDivine: 1.5 },
    { entryKey: 'unpriced', statIds: [b, c, s] },
  ];
}

it('has a worker that answers each kind of request with what core returns', async () => {
  const pools = poolFile as unknown as JewelPools;
  const posted: unknown[] = [];
  const scope = new EventTarget();
  vi.stubGlobal('addEventListener', scope.addEventListener.bind(scope));
  vi.stubGlobal('postMessage', (answer: unknown) => {
    posted.push(answer);
  });
  await import('./stash-search.worker');
  const triples = triplesOf(pools.Ruby);
  for (const kind of ['searches', 'chances']) {
    scope.dispatchEvent(new MessageEvent('message', { data: { kind, jewelType: 'Ruby', triples, threshold: 2 } }));
  }
  expect(posted).toEqual([stashSearches(pools.Ruby, triples, 2), craftChances(pools.Ruby, triples, 2)]);
});

it.each([1, 2])('copies the text that core returns for the same prices at %s div', async (threshold) => {
  const triples = { Ruby: triplesOf(POOLS.Ruby), Emerald: triplesOf(POOLS.Emerald), Sapphire: triplesOf(POOLS.Sapphire) };
  mount(strip(threshold, triples));
  worker().answerAll((request) => buildRequest(POOLS, request));
  const types: readonly RareJewelType[] = ['Ruby', 'Emerald', 'Sapphire'];
  for (const jewelType of types) {
    const { jackpot, good } = stashSearches(POOLS[jewelType], triples[jewelType], threshold);
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose: the clipboard holds one text at a time
    await press(button('jackpot', jewelType));
    expect(written.at(-1)).toBe(jackpot.state === 'ready' ? jackpot.text : jackpot.state);
    expect(coverage()).toContain(`${jewelType} Jackpot: finds the one triple with a price of 10.00 div or more. 1 more has no price.`);
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose: the clipboard holds one text at a time
    await press(button('good', jewelType));
    expect(written.at(-1)).toBe(good.state === 'ready' ? good.text : good.state);
    expect(written.at(-1)).toMatch(new RegExp(`^${jewelType.toLowerCase()} "`));
    const found = threshold === 1 ? 'all 2 triples' : 'the one triple';
    expect(coverage()).toContain(`${jewelType} Good: finds ${found} with a price of ${threshold.toFixed(2)} div or more. 1 more has no price.`);
  }
});
