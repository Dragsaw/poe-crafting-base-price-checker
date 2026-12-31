import { act, type JSX } from 'react';

import { mount, mountedContainer, unmount } from '../test-support/dom';
import { PageProvider } from '../theme/PageProvider';
import type { PageMode } from './page-mode';

/** Opens `address` and mounts the page on it. */
export function openPage(address: string, page: JSX.Element): void {
  history.replaceState(undefined, '', address);
  mount(<PageProvider>{page}</PageProvider>);
}

export function closePage(): void {
  unmount();
  history.replaceState(undefined, '', '/');
}

export function find(selector: string): HTMLElement | undefined {
  return mountedContainer()?.querySelector<HTMLElement>(selector) ?? undefined;
}

export function click(selector: string): void {
  const target = find(selector);
  if (target === undefined) {
    throw new Error(`nothing matches ${selector}`);
  }
  act(() => {
    target.click();
  });
}

export function selectMode(mode: PageMode): void {
  click(`button[data-mode-option="${mode}"]`);
}

export function activeMode(): string | undefined {
  return find('[data-mode-switch] [aria-current]')?.dataset['modeOption'];
}

/** The switch bar is the first element of the page, outside the frame and the header bar. */
export function isSwitchAboveFrame(): boolean {
  const bar = find('[data-mode-switch]');
  return bar?.closest('[data-frame], [data-header-bar]') === null && bar.nextElementSibling?.hasAttribute('data-frame') === true;
}
