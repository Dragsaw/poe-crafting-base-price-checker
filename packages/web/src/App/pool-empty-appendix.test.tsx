import { afterEach, describe, expect, it } from 'vitest';

import { ready } from './pick-up-filter-support';
import { RAW_RANKS_NOTE } from '../list/UnrankableAppendix';
import { bows, frame, standardWorld, SUFFIX, TARGET, tier } from '../recipe/craft-recipe/test-support';
import { JOINER } from '../shared/text';
import { unmount } from '../test-support/dom';
import { hoursBefore, priced, rawEntry } from '../test-support/list-fixtures';

afterEach(() => {
  unmount();
  localStorage.clear();
});

// The published suffix pool weighs nothing, so the slot is empty under every recipe (state 15b).
function emptySuffixWorld(): ReturnType<typeof standardWorld> {
  const now = Date.now();
  const recurveBow = rawEntry('Recurve Bow', 82, { categoryId: 'weapon.bow', className: 'Bows' });
  return standardWorld({
    tracked: [bows, recurveBow],
    dataset: [priced(bows, 1, hoursBefore(now, 1)), priced(recurveBow, 0.5, hoursBefore(now, 1))],
    classes: [['weapon.bow', 'Bows', [[tier(TARGET, 10, 1)], [tier(SUFFIX, 0, 50)]]]],
  });
}

describe('the state 15b note on the page', () => {
  it('prints the class-wide pool empty note, then the state 16 note', async () => {
    await ready(emptySuffixWorld(), 'perfect');
    const rows = [...frame().querySelectorAll('[data-appendix-row]')];
    expect(rows.map((row) => row.querySelector('[data-cell="reason"]')?.textContent)).toEqual(['pool empty']);
    expect(rows.map((row) => row.querySelector('[data-cell="note"]')?.textContent)).toEqual([
      `ranks once the weights file gives each slot a mod that rolls${JOINER}${RAW_RANKS_NOTE}`,
    ]);
  });
});
