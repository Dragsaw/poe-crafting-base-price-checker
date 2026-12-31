import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FETCH_FAILURE_TITLE, REFUSAL_TITLE } from '../frame/FailureScreen';
import { ROW_SLOT_COUNT } from '../frame/RowSlots';
import { sharedServer } from '../test-support/artifact-server';
import { flush, mountedContainer, settleTo } from '../test-support/dom';
import { serveBothModes } from '../test-support/rare-jewels-server';
import { MODE_FAILED, RELOAD } from './ModeBoundary';
import { MODE_LABEL } from './ModeSwitch';
import { activeMode, click, closePage, find, isSwitchAboveFrame, openPage, selectMode } from './test-support';

const server = await sharedServer();
const LAZY_MODULE = '../rare-jewels/RareJewels';
const experience = Object.values(
  import.meta.glob<string>('../../../../docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
)[0];

/** Opens `address` with `factory` as the lazy module. `lazy()` keeps its result, so each test takes a new router. */
async function openWith(address: string, factory: () => unknown, onReload?: () => void): Promise<void> {
  vi.resetModules();
  vi.doMock(LAZY_MODULE, factory as () => Promise<object>);
  const { PageRouter } = await import('./PageRouter');
  openPage(address, onReload === undefined ? <PageRouter /> : <PageRouter onReload={onReload} />);
}

beforeEach(() => {
  // React reports each error that a boundary catches.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  closePage();
  vi.doUnmock(LAZY_MODULE);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Crafting Bases', () => {
  it('does not load the lazy module, which a switch then loads once', async () => {
    const load = vi.fn(() => ({ RareJewels: (): JSX.Element => <div data-stub="" /> }));
    const requested = serveBothModes(server);
    await openWith('/', load);
    await settleTo('ready');
    expect(load).toHaveBeenCalledTimes(0);
    expect(requested().filter((path) => path.includes('rare-jewels'))).toEqual([]);
    selectMode('rare-jewels');
    await vi.waitFor(async () => {
      await flush();
      expect(find('[data-stub]')).toBeDefined();
    });
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('a pending lazy import', () => {
  it('shows the bare frame under the switch', async () => {
    serveBothModes(server);
    await openWith('/?mode=rare-jewels', () => Promise.withResolvers<object>().promise);
    await flush();
    const frame = find('[data-frame]');
    expect(frame?.dataset['state']).toBe('pending');
    expect(isSwitchAboveFrame()).toBe(true);
    expect(frame?.querySelectorAll('[data-row-slot]')).toHaveLength(ROW_SLOT_COUNT);
    expect(frame?.querySelector('button, input, [role="tab"], [aria-current], [data-page-tail], [data-footer-legend], [data-column-header]')).toBeNull();
    expect(frame?.textContent.trim()).toBe('');
  });
});

function BrokenMode(): JSX.Element {
  throw new Error('a defect of the mode');
}

describe('the switch', () => {
  it('takes its accessibility label from EXPERIENCE.md', async () => {
    serveBothModes(server);
    await openWith('/', () => ({}));
    expect(find('[data-mode-options]')?.getAttribute('aria-label')).toBe(MODE_LABEL);
    expect(experience).toContain(`accessibility label, not on screen: \`${MODE_LABEL}\``);
  });
});

describe('state 57', () => {
  it.each([
    ['the lazy import rejects', () => Promise.reject(new Error('no such chunk'))],
    ['the mode throws in a render', () => ({ RareJewels: BrokenMode })],
  ])('shows when %s, under a usable switch', async (_fault, factory) => {
    serveBothModes(server);
    const reload = vi.fn();
    await openWith('/?mode=rare-jewels', factory, reload);
    await settleTo('failed');
    expect(isSwitchAboveFrame()).toBe(true);
    expect(activeMode()).toBe('rare-jewels');
    expect(find('[role="alert"]')?.textContent).toBe(`${MODE_FAILED}${RELOAD}`);
    expect(mountedContainer()?.textContent).not.toContain(FETCH_FAILURE_TITLE);
    expect(mountedContainer()?.textContent).not.toContain(REFUSAL_TITLE);
    expect(reload).toHaveBeenCalledTimes(0);
    click('[data-show-more="reload"]');
    expect(reload).toHaveBeenCalledTimes(1);
    selectMode('crafting-bases');
    await settleTo('ready');
    expect(find('[data-page-tail]')).toBeDefined();
  });

  it('prints the words of EXPERIENCE.md', () => {
    expect(experience).toContain(`\`${MODE_FAILED}\` · action \`${RELOAD}\``);
  });

  it('reloads the page when nothing replaces the action', async () => {
    serveBothModes(server);
    await openWith('/?mode=rare-jewels', () => Promise.reject(new Error('no such chunk')));
    await settleTo('failed');
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    click('[data-show-more="reload"]');
    vi.unstubAllGlobals();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
