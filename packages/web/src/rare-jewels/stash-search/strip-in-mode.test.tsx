import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PageRouter } from '../../mode/PageRouter';
import { closePage, find, openPage, selectMode } from '../../mode/test-support';
import { sharedServer } from '../../test-support/artifact-server';
import { flush, settleTo } from '../../test-support/dom';
import { serveBothModes } from '../../test-support/rare-jewels-server';
import { pastDebounce, typeInto } from '../../test-support/threshold-input';
import { all, choose, openMode, OLD_LEAGUE, pick, pricedAt, published, statId, triple } from '../test-support';
import { SEARCHES_UNAVAILABLE } from './stash-search-copy';
import { button, FakeWorker, plainAnswer, press, stubClipboard, stubWorker, worker } from './stash-test-support';

const server = await sharedServer();

beforeEach(stubWorker);
afterEach(() => {
  closePage();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const TRIPLES = [
  published(triple(['p1', 'p2', 's1']), pricedAt(12)),
  published(triple(['p1', 'p3', 's1']), pricedAt(3, { league: OLD_LEAGUE })),
  published(triple(['p1', 'p4', 's1'], { jewelType: 'Emerald' }), pricedAt(1.5)),
  { entry: triple(['p1', 'p5', 's1'], { jewelType: 'Emerald' }) },
];

it('stands under the filters and above the view tabs, and asks for the prices of the active league', async () => {
  // The config names another league than the price file, as after a league change.
  await openMode(TRIPLES, OLD_LEAGUE);
  const strip = find('[data-stash-strip]');
  expect(strip?.previousElementSibling?.hasAttribute('data-header-bar')).toBe(true);
  expect(strip?.nextElementSibling?.hasAttribute('data-view-bar')).toBe(true);
  worker().answerAll(plainAnswer);
  const asked = worker().requests.map(({ jewelType, triples }) => [jewelType, triples.map(({ priceDivine }) => priceDivine)]);
  expect(asked).toEqual([['Ruby', [12, undefined]], ['Emerald', [1.5, undefined]], ['Sapphire', []]]);
});

it('does not change with a filter or a view, and then starts no build (E06-REQ-07, OQ-57)', async () => {
  await openMode(TRIPLES);
  worker().answerAll(plainAnswer);
  const before = find('[data-stash-strip]')?.cloneNode(true);
  expect(before?.textContent).toContain('Emerald');
  choose('jewel-type', 'Ruby');
  pick('archetype', 'Ruby-main');
  pick('modifiers', statId('p2'));
  choose('view', 'jackpots');
  expect(find('[data-stash-strip]')).toBeDefined();
  choose('view', 'synergy');
  expect(all('[data-option]:checked').length).toBeGreaterThan(0);
  // eslint-disable-next-line unicorn/no-null -- boundary: `isEqualNode` takes `null` for no node
  expect(find('[data-stash-strip]')?.isEqualNode(before ?? null)).toBe(true);
  expect(worker().log).toHaveLength(3);
});

it('builds again for a new Payout Threshold, and copies the new text', async () => {
  const written: string[] = [];
  stubClipboard((text) => {
    written.push(text);
    return Promise.resolve();
  });
  await openMode(TRIPLES);
  worker().answerAll(plainAnswer);
  expect(all('[data-triple-row]')).toHaveLength(2);
  typeInto(find('[data-payout-threshold] input') as HTMLInputElement, '2');
  await pastDebounce();
  // The rows follow before the texts are ready.
  expect(all('[data-triple-row]')).toHaveLength(1);
  expect([button('good', 'Ruby').disabled, button('jackpot', 'Ruby').disabled]).toEqual([true, false]);
  worker().answerAll(plainAnswer);
  await press(button('good', 'Ruby'));
  expect(written).toEqual(['Ruby good 2']);
});

it('keeps the views when the searches are not available', async () => {
  await openMode(TRIPLES);
  worker().fail();
  expect(find('[data-stash-line="unavailable"]')?.textContent).toBe(SEARCHES_UNAVAILABLE);
  expect(find('[data-stash-strip]')).toBeUndefined();
  expect(all('[data-triple-row]').length).toBeGreaterThan(0);
  choose('view', 'synergy');
  expect(find('[data-frame]')?.dataset['state']).toBe('ready');
});

it('starts no worker at /, and ends it when the player leaves the mode (INV-16, E06-REQ-09)', async () => {
  serveBothModes(server);
  openPage('/', <PageRouter />);
  await settleTo('ready');
  expect(FakeWorker.all).toEqual([]);
  selectMode('rare-jewels');
  await vi.waitFor(async () => {
    await flush();
    expect(FakeWorker.all).toHaveLength(1);
  });
  selectMode('crafting-bases');
  expect(FakeWorker.all.map(({ isTerminated }) => isTerminated)).toEqual([true]);
});
