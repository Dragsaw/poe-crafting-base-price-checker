import { afterEach, expect, it } from 'vitest';

import { flush, mount, unmount } from '../../test-support/dom';
import { hover } from '../../test-support/hover';
import { PageProvider } from '../../theme/PageProvider';
import { MarkSlot } from './MarkSlot';

afterEach(unmount);

it('opens the words of a mark to its right by default (DESIGN.md `mark-tooltip.anchor`)', async () => {
  const view = mount(
    <PageProvider>
      <MarkSlot trust={{ verdict: 'rough', reasons: [] }} />
    </PageProvider>,
  );
  hover(view.querySelector('[data-row-mark]'));
  await flush();
  expect(document.querySelector('[data-mark-tooltip]')?.parentElement?.style.left).toBe('6px');
});
