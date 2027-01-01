import type { RareJewelType } from '@poe/contracts';
import type { StashSearches } from '@poe/core';
import { act, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { find } from '../../mode/test-support';
import { mount, mountedContainer, rerender, unmount } from '../../test-support/dom';
import { hover, leave } from '../../test-support/hover';
import type { StashSearchRequest } from './build-request';
import { COVERAGE_HINT, NAMES_CREDIT, PREPARING_WORD, SEARCHES_UNAVAILABLE, STRIP_HINT } from './stash-search-copy';
import { button, coverage, FakeWorker, plainAnswer, ready, SOME_TRIPLES, stubWorker, worker } from './stash-test-support';
import { StashSearchStrip } from './StashSearchStrip';

const sheets = import.meta.glob<string>(['../../frame/frame.css', './stash-search.css'], { eager: true, query: '?raw', import: 'default' });

beforeEach(stubWorker);
afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

const strip = (threshold: number, triples = SOME_TRIPLES) => <StashSearchStrip triples={triples} threshold={threshold} />;

function open(answer: (request: StashSearchRequest) => StashSearches = plainAnswer): void {
  mount(strip(1));
  worker().answerAll(answer);
}

/** The buttons that are on, as `good-Ruby`. */
const on = (): string[] => buttons().filter((each) => !each.disabled).map((each) => each.dataset['stashButton'] ?? '');
const buttons = (): HTMLButtonElement[] => [...(mountedContainer()?.querySelectorAll<HTMLButtonElement>('[data-stash-button]') ?? [])];
const lines = (): string[] => [...(mountedContainer()?.querySelectorAll('[data-stash-line="reason"]') ?? [])].map((line) => line.textContent);
const preparing = (row: string): string | undefined => find(`[data-stash-row="${row}"] [data-stash-preparing]`)?.textContent;

const hintAndCredit = (): (string | undefined)[] => [find('[data-stash-hint]')?.textContent, find('[data-stash-line="credit"]')?.textContent];
const outlineOf = (each: HTMLElement): string => getComputedStyle(each).borderTopStyle;
const shown = (): string | undefined => mountedContainer()?.textContent;
/** The button that the coverage line speaks of. */
const starts = (): string | undefined => coverage()?.split(':', 1)[0];

const JACKPOTS = ['jackpot-Ruby', 'jackpot-Emerald', 'jackpot-Sapphire'];
const GOODS = ['good-Ruby', 'good-Emerald', 'good-Sapphire'];

describe('the build queue', () => {
  it('sends one request at a time, and turns on each type as it arrives', () => {
    mount(strip(1));
    expect(worker().log).toEqual(['Ruby 1']);
    expect(on()).toEqual([]);
    expect([preparing('jackpot'), preparing('good')]).toEqual([PREPARING_WORD, PREPARING_WORD]);
    worker().answer(plainAnswer(worker().last));
    expect(worker().log).toEqual(['Ruby 1', 'Emerald 1']);
    expect(on()).toEqual(['jackpot-Ruby', 'good-Ruby']);
    expect([preparing('jackpot'), preparing('good')]).toEqual([PREPARING_WORD, PREPARING_WORD]);
    worker().answerAll(plainAnswer);
    expect(worker().log).toEqual(['Ruby 1', 'Emerald 1', 'Sapphire 1']);
    expect(on()).toEqual([...JACKPOTS, ...GOODS]);
    expect([preparing('jackpot'), preparing('good')]).toEqual([undefined, undefined]);
    expect(worker().url.href).toContain('stash-search.worker');
  });

  it('turns Good off and keeps Jackpot on while the threshold changes (E06-REQ-06)', () => {
    open();
    rerender(strip(1.5));
    expect(on()).toEqual(JACKPOTS);
    expect([preparing('jackpot'), preparing('good')]).toEqual([undefined, PREPARING_WORD]);
    worker().answer(plainAnswer(worker().last));
    expect(on()).toEqual([...JACKPOTS, 'good-Ruby']);
    expect(find('[data-stash-row="good"] [data-stash-limit]')?.textContent).toBe('1.50 div');
    expect(find('[data-stash-row="jackpot"] [data-stash-limit]')?.textContent).toBe('10.00 div');
  });

  it('lets the last of several thresholds win, and starts with the type that waits longest', () => {
    open();
    for (const threshold of [1.1, 1.2, 1.3]) {
      rerender(strip(threshold));
    }
    expect(worker().log.slice(3)).toEqual(['Ruby 1.1']);
    worker().answer(plainAnswer(worker().last));
    expect(on()).toEqual(JACKPOTS);
    expect(worker().log.slice(3)).toEqual(['Ruby 1.1', 'Emerald 1.3']);
    worker().answer(plainAnswer(worker().last));
    worker().answer(plainAnswer(worker().last));
    expect(worker().log.slice(3)).toEqual(['Ruby 1.1', 'Emerald 1.3', 'Sapphire 1.3', 'Ruby 1.3']);
    expect(on()).toEqual([...JACKPOTS, 'good-Emerald', 'good-Sapphire']);
  });

  it('keeps a Good text on when its value returns before the late answer for another one', () => {
    open();
    rerender(strip(2));
    rerender(strip(1));
    expect(on()).toEqual([...JACKPOTS, ...GOODS]);
    worker().answer(plainAnswer(worker().last));
    expect(on()).toEqual([...JACKPOTS, ...GOODS]);
    expect(worker().log.slice(3)).toEqual(['Ruby 2']);
  });

  it('offers nothing of old prices, not even an answer that was under way', () => {
    open();
    rerender(strip(1.5));
    rerender(strip(1.5, structuredClone(SOME_TRIPLES)));
    expect(on()).toEqual([]);
    worker().answer(plainAnswer(worker().last));
    expect(on()).toEqual([]);
    worker().answer(plainAnswer(worker().last));
    expect(on()).toEqual(['jackpot-Emerald', 'good-Emerald']);
  });

  it('sends nothing for a render with the same input', () => {
    open();
    rerender(strip(1));
    expect(worker().log).toHaveLength(3);
  });

  it('ends the worker with the strip, also in StrictMode (E06-REQ-09)', () => {
    mount(<StrictMode>{strip(1)}</StrictMode>);
    expect(FakeWorker.all).toHaveLength(2);
    worker().answerAll(plainAnswer);
    expect(on()).toEqual([...JACKPOTS, ...GOODS]);
    unmount();
    expect(FakeWorker.all.map(({ isTerminated }) => isTerminated)).toEqual([true, true]);
  });
});

describe('a worker that fails (E06-REQ-08)', () => {
  it('replaces the strip with one line on an error, and ends', () => {
    mount(strip(1));
    const started = worker();
    started.fail();
    expect(shown()).toBe(SEARCHES_UNAVAILABLE);
    expect(started.isTerminated).toBe(true);
    rerender(strip(2));
    expect(FakeWorker.all).toHaveLength(1);
    expect(started.log).toEqual(['Ruby 1']);
  });

  it('replaces the strip when the worker cannot start', () => {
    vi.stubGlobal('Worker', undefined);
    mount(strip(1));
    expect(shown()).toBe(SEARCHES_UNAVAILABLE);
  });
});

describe('a button that is off (E06-REQ-08)', () => {
  const answerFor = (states: Partial<Record<RareJewelType, StashSearches>>) => (request: StashSearchRequest): StashSearches => states[request.jewelType] ?? plainAnswer(request);
  const NO_PRICE: StashSearches = { jackpot: { state: 'no-price' }, good: { state: 'no-price' }, unpricedCount: 4 };
  const BELOW: StashSearches = { jackpot: { state: 'none-at-limit' }, good: { state: 'none-at-limit' }, unpricedCount: 937 };

  it('says once that types have no price', () => {
    open(answerFor({ Ruby: NO_PRICE, Sapphire: NO_PRICE }));
    expect(on()).toEqual(['jackpot-Emerald', 'good-Emerald']);
    expect(lines()).toEqual(['Ruby and Sapphire are off: no prices yet.']);
  });

  it('gives a reason when all types are off', () => {
    open(() => NO_PRICE);
    expect(lines()).toEqual(['Ruby, Emerald and Sapphire are off: no prices yet.']);
    unmount();
    open(() => BELOW);
    expect(on()).toEqual([]);
    expect(lines()).toHaveLength(6);
  });

  it('asks for no click while no button can work, and still does while the texts are prepared', () => {
    mount(strip(1));
    expect(coverage()).toBe(COVERAGE_HINT);
    worker().answerAll(() => BELOW);
    expect(find('[data-stash-coverage]')).toBeUndefined();
    rerender(strip(2));
    expect(find('[data-stash-coverage]')).toBeUndefined();
    worker().answerAll(() => ({ ...BELOW, good: ready('g') }));
    expect(coverage()).toBe(COVERAGE_HINT);
  });

  it('says for each row that nothing is at its value', () => {
    open(answerFor({ Ruby: BELOW, Sapphire: { ...BELOW, good: ready('s') } }));
    expect(on()).toEqual(['jackpot-Emerald', 'good-Emerald', 'good-Sapphire']);
    expect(lines()).toEqual([
      'Ruby Jackpot is off: no triple has a price of 10.00 div or more. 937 Ruby triples have no price yet.',
      'Sapphire Jackpot is off: no triple has a price of 10.00 div or more. 937 Sapphire triples have no price yet.',
      'Ruby Good is off: no triple has a price of 1.00 div or more. 937 Ruby triples have no price yet.',
    ]);
  });

  it('keeps the place of the lines of Good, unseen, while a new threshold is under way', () => {
    open(answerFor({ Ruby: { ...BELOW, jackpot: ready('r') } }));
    expect(lines()).toEqual(['Ruby Good is off: no triple has a price of 1.00 div or more. 937 Ruby triples have no price yet.']);
    const before = find('[data-stash-coverage]')?.childElementCount;
    rerender(strip(0.5));
    expect(lines()).toEqual([]);
    const past = find('[data-stash-line="past-reason"]');
    expect([past?.style.visibility, past?.ariaHidden]).toEqual(['hidden', 'true']);
    expect(past?.textContent).toMatch(/^Ruby Good is off: /);
    expect(find('[data-stash-coverage]')?.childElementCount).toBe(before);
    worker().answerAll(plainAnswer);
    expect(find('[data-stash-line="past-reason"]')).toBeUndefined();
  });

  it('says that no search text works', () => {
    const { leftOut } = ready('', { leftOut: [12] });
    open(answerFor({ Ruby: { jackpot: { state: 'no-text', leftOut }, good: { state: 'no-text', leftOut }, unpricedCount: 0 } }));
    expect(on()).not.toContain('jackpot-Ruby');
    expect(lines()).toEqual(['Ruby Jackpot: no search text works for these prices.', 'Ruby Good: no search text works for these prices.']);
  });
});

it('names the triples that a Jackpot leaves out at all times, and not those of Good (INV-24)', () => {
  open((request) => ({ jackpot: ready('j', { leftOut: request.jewelType === 'Ruby' ? [15, 11] : [] }), good: ready('g', { leftOut: [3] }), unpricedCount: 0 }));
  expect(lines()).toEqual(['Ruby Jackpot misses 2 triples. The highest price among them is 15.00 div.']);
  expect(coverage()).toBe(COVERAGE_HINT);
});

it('names a gap of one triple, for each type that has one (INV-24)', () => {
  open((request) => ({ ...plainAnswer(request), jackpot: ready('j', { leftOut: request.jewelType === 'Ruby' ? [] : [11] }) }));
  expect(lines()).toEqual(['Emerald Jackpot misses 1 triple, with a price of 11.00 div.', 'Sapphire Jackpot misses 1 triple, with a price of 11.00 div.']);
});

it('shows the hint and the credit before and after the texts are ready (E06-REQ-09)', () => {
  mount(strip(1));
  expect(hintAndCredit()).toEqual([STRIP_HINT, NAMES_CREDIT]);
  worker().answerAll(plainAnswer);
  expect(hintAndCredit()).toEqual([STRIP_HINT, NAMES_CREDIT]);
});

it('marks each value as a least value (INV-18)', () => {
  open();
  expect(mountedContainer()?.querySelectorAll('[data-stash-limit] svg')).toHaveLength(2);
  expect(button('jackpot', 'Ruby').ariaLabel).toBe('Copy the jackpot search for Ruby');
});

it('draws a solid outline on a button that is on, and a dashed one on a button that is off (INV-18)', () => {
  open((request) => (request.jewelType === 'Ruby' ? { jackpot: { state: 'no-price' }, good: { state: 'no-price' }, unpricedCount: 1 } : plainAnswer(request)));
  const style = document.createElement('style');
  style.textContent = Object.values(sheets).join('\n');
  mountedContainer()?.append(style);
  expect([outlineOf(button('good', 'Emerald')), outlineOf(button('good', 'Ruby'))]).toEqual(['solid', 'dashed']);
  style.remove();
});

describe('the coverage line (E06-REQ-07)', () => {
  it('speaks of the button with the pointer, else of the one with the focus', () => {
    open();
    expect(coverage()).toBe(COVERAGE_HINT);
    act(() => {
      button('good', 'Ruby').focus();
    });
    expect(starts()).toBe('Ruby Good');
    hover(button('jackpot', 'Sapphire'));
    expect(starts()).toBe('Sapphire Jackpot');
    leave(button('jackpot', 'Sapphire'));
    expect(starts()).toBe('Ruby Good');
    act(() => {
      button('good', 'Ruby').blur();
    });
    expect(coverage()).toBe(COVERAGE_HINT);
  });

  it('forgets the pointer that left while the button was off', () => {
    open();
    hover(button('good', 'Ruby'));
    rerender(strip(2));
    // A browser sends the events of a button that is off to the element around it.
    leave(button('good', 'Ruby').parentElement);
    worker().answerAll(plainAnswer);
    expect(coverage()).toBe(COVERAGE_HINT);
  });

  it('shows one line, and hides the others from a screen reader', () => {
    open();
    hover(button('good', 'Emerald'));
    const all = [...(find('[data-stash-coverage]')?.children ?? [])] as HTMLElement[];
    expect(all).toHaveLength(7);
    expect(new Set(all.map((line) => line.style.gridArea)).size).toBe(1);
    expect(all[0]?.style.gridArea).not.toBe('');
    expect(all.filter((line) => line.style.visibility === 'visible' && line.ariaHidden !== 'true').map((line) => line.textContent)).toEqual([coverage()]);
  });
});
