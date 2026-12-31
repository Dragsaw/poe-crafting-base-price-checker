import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { ARTIFACT_ORDER, ARTIFACTS } from '../load/artifacts';
// Loaded here, so the lazy import of the router resolves from the module cache.
import '../rare-jewels/RareJewels';
import { sharedServer } from '../test-support/artifact-server';
import { settleTo } from '../test-support/dom';
import { serveBothModes } from '../test-support/rare-jewels-server';
import { modeSwitch, px, spacing } from '../theme/tokens';
import { MODE_SEGMENTS } from './ModeSwitch';
import { PageRouter } from './PageRouter';
import { activeMode, closePage, find, isSwitchAboveFrame, openPage, selectMode } from './test-support';

const server = await sharedServer();

afterEach(closePage);

describe('the address', () => {
  it.each([
    ['/', 'crafting-bases'],
    ['/?mode=rare-jewels', 'rare-jewels'],
    ['/?mode=x', 'crafting-bases'],
    ['/?mode=', 'crafting-bases'],
  ])('opens the mode of %s', async (address, mode) => {
    serveBothModes(server);
    openPage(address, <PageRouter />);
    await settleTo('ready');
    expect(activeMode()).toBe(mode);
    expect(find('[data-page-tail]') !== undefined).toBe(mode === 'crafting-bases');
    expect(isSwitchAboveFrame()).toBe(true);
  });

  it('follows a click on each segment, with no history step, and keeps the rest of the address', async () => {
    serveBothModes(server);
    openPage('/?a=1&mode=x&b=2#here', <PageRouter />);
    await settleTo('ready');
    const steps = history.length;
    selectMode('rare-jewels');
    await settleTo('ready');
    expect(activeMode()).toBe('rare-jewels');
    expect(find('[data-page-tail]')).toBeUndefined();
    expect(Object.fromEntries(new URLSearchParams(location.search))).toEqual({ a: '1', b: '2', mode: 'rare-jewels' });
    expect(location.hash).toBe('#here');
    selectMode('crafting-bases');
    await settleTo('ready');
    expect(activeMode()).toBe('crafting-bases');
    expect(find('[data-page-tail]')).toBeDefined();
    expect(location.search).toBe('?a=1&b=2');
    expect(location.hash).toBe('#here');
    expect(history).toHaveLength(steps);
  });

  it('follows a history move to an address of the other mode', async () => {
    serveBothModes(server);
    openPage('/', <PageRouter />);
    await settleTo('ready');
    for (const [address, mode] of [['/?mode=rare-jewels', 'rare-jewels'], ['/', 'crafting-bases']] as const) {
      history.replaceState(undefined, '', address);
      act(() => {
        dispatchEvent(new PopStateEvent('popstate'));
      });
      // eslint-disable-next-line no-await-in-loop -- sequential on purpose: each address is followed before the next
      await settleTo('ready');
      expect(activeMode()).toBe(mode);
      expect(find('[data-page-tail]') !== undefined).toBe(mode === 'crafting-bases');
    }
  });
});

describe('the switch bar', () => {
  it('marks the active segment by element and weight, not by colour alone (INV-18)', async () => {
    serveBothModes(server);
    openPage('/', <PageRouter />);
    await settleTo('ready');
    expect(MODE_SEGMENTS.map(({ id }) => find(`[data-mode-option="${id}"]`)?.textContent)).toEqual(['Crafting Bases', 'Rare Jewels']);
    const active = find('[data-mode-option="crafting-bases"]');
    expect(active?.tagName).toBe('SPAN');
    expect(active?.getAttribute('aria-current')).toBe('true');
    expect(active?.style.fontWeight).toBe('600');
    const other = find('[data-mode-option="rare-jewels"]');
    expect(other?.tagName).toBe('BUTTON');
    expect(other?.hasAttribute('aria-current')).toBe(false);
    expect(other?.style.fontWeight).not.toBe('600');
  });

  it('takes the box of the frame at its own height, and does not stick', async () => {
    serveBothModes(server);
    openPage('/', <PageRouter />);
    await settleTo('ready');
    const bar = find('[data-mode-switch]');
    const frame = find('[data-frame]');
    for (const property of ['minWidth', 'maxWidth', 'padding', 'margin', 'boxSizing'] as const) {
      expect(bar?.style[property], property).toBe(frame?.style[property]);
    }
    expect(bar?.style.minWidth).toBe(spacing['content-min']);
    const line = find('[data-mode-switch] > div');
    expect(line?.style.height).toBe(px(modeSwitch.height));
    expect([bar?.style.position, line?.style.position]).toEqual(['', '']);
  });

  it('stays above the failure screen of Crafting Bases, and Rare Jewels opens from it', async () => {
    serveBothModes(server, { root: { dataset: { kind: 'json', body: { schemaVersion: '99.0.0' } } } });
    openPage('/', <PageRouter />);
    await settleTo('refused');
    expect(isSwitchAboveFrame()).toBe(true);
    selectMode('rare-jewels');
    await settleTo('ready');
    expect(find('[data-failure]')).toBeUndefined();
  });
});

describe('the requests of each mode', () => {
  it('fetches at the plain address the seven files and no rare-jewels file', async () => {
    const requested = serveBothModes(server);
    openPage('/', <PageRouter />);
    await settleTo('ready');
    const seven = ARTIFACT_ORDER.map((key) => ARTIFACTS[key].path);
    expect(requested()).toEqual(seven.toSorted((a, b) => a.localeCompare(b)));
  });

  it('fetches in Rare Jewels exactly the files of AD-51', async () => {
    const requested = serveBothModes(server);
    openPage('/?mode=rare-jewels', <PageRouter />);
    await settleTo('ready');
    expect(requested()).toEqual([
      'catalogue/stats.json',
      'config.json',
      'rare-jewels/dataset.json',
      'rare-jewels/sync-report.json',
      'rare-jewels/tracked.json',
      'weights.json',
    ]);
  });

  it('opens Rare Jewels from its own address beside a refused root dataset', async () => {
    serveBothModes(server, { root: { dataset: { kind: 'json', body: { schemaVersion: '99.0.0' } } } });
    openPage('/?mode=rare-jewels', <PageRouter />);
    await settleTo('ready');
    expect(activeMode()).toBe('rare-jewels');
    expect(find('[data-failure]')).toBeUndefined();
  });

  it('opens Crafting Bases beside a refused rare-jewels dataset', async () => {
    serveBothModes(server, { rare: { 'rare-jewels/dataset.json': { kind: 'json', body: { schemaVersion: '99.0.0' } } } });
    openPage('/', <PageRouter />);
    await settleTo('ready');
    selectMode('rare-jewels');
    await settleTo('refused');
    expect(isSwitchAboveFrame()).toBe(true);
    selectMode('crafting-bases');
    await settleTo('ready');
    expect(find('[data-failure]')).toBeUndefined();
  });
});
