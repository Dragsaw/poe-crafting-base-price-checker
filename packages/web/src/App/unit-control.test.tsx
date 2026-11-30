import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { unitEmptyCopy } from '../list/list-statement';
import { COLLAPSE_COPY, expandCopy } from '../list/RankedList';
import { UNIT_CONTROL_LABEL, UNIT_SEGMENTS, type UnitView } from '../list/ranked-list/unit-view';
import { belt, BOWS, bows, chase, option, RATES, serveWorld, standardWorld, staves } from '../recipe/craft-recipe/test-support';
import { DEFAULT_THRESHOLD, FIRST_VISIT_CRAFTING_ITEM_LEVEL, TOP_ROWS } from '../shared/product';
import { gatedArtifacts, serveArtifacts } from '../test-support/artifact-server';
import { hoursBefore, priced, rawEntry } from '../test-support/list-fixtures';
import { cellIn, rowsIn, settleTo, unmount } from '../test-support/dom';
import { THRESHOLD_STORAGE_KEY } from '../threshold/threshold-storage';
import { frame, mount, server } from './test-support';

afterEach(unmount);
beforeEach(() => {
  localStorage.clear();
});

const CLASS_COUNT = 24;
const RAW_PRICES = [2.05, 1.55, 1.05, 0.55];

/** 24 Item Classes, from EV 2.20 down in steps of 0.10, and four Raw Bases ranked among them. */
function longWorld(): Parameters<typeof serveWorld>[0] {
  const now = Date.now();
  const classes = Array.from({ length: CLASS_COUNT }, (_unused, index) => chase(`test.c${String(index)}`, `Class ${String(index + 10)}`));
  const raws = RAW_PRICES.map((_price, index) => rawEntry(`Raw Base ${String(index + 10)}`));
  return standardWorld({
    tracked: [...classes, ...raws],
    dataset: [
      // Perfect orbs, the first-visit recipe: EV = price − 0.30.
      ...classes.map((entry, index) => priced(entry, 2.5 - index * 0.1, hoursBefore(now, 1))),
      ...raws.map((entry, index) => priced(entry, RAW_PRICES[index] ?? 0, hoursBefore(now, 1))),
    ],
    classes: classes.map((entry) => [entry.categoryId, entry.className, BOWS] as const),
  });
}

async function readyOnLongList(): Promise<void> {
  serveWorld(longWorld());
  mount();
  await settleTo('ready');
}

function pick(unit: UnitView): void {
  const segment = frame().querySelector<HTMLElement>(`[data-unit-option="${unit}"]`);
  if (segment === null) {
    throw new Error(`no ${unit} segment`);
  }
  act(() => {
    segment.click();
  });
}

function activeUnit(): string | undefined {
  return frame().querySelector<HTMLElement>('[data-unit-option][aria-current]')?.dataset['unitOption'];
}

function affordance(): HTMLButtonElement | null {
  return frame().querySelector<HTMLButtonElement>('[data-expand-affordance]');
}

function grow(): void {
  act(() => {
    affordance()?.click();
  });
}

function isRaw(row: HTMLElement): boolean {
  return row.dataset['raw'] !== undefined;
}

function rows(): HTMLElement[] {
  return rowsIn(frame());
}

/** Each row's name, with its numeral as printed and its emphasis tier. */
function numerals(): Map<string, string> {
  return new Map(rows().map((row) => [cellIn(row, 'name').textContent, `${cellIn(row, 'rank').textContent} tier ${row.dataset['tier'] ?? ''}`]));
}

describe('the unit control on the column header (Interaction 10)', () => {
  it('prints the three Copy Deck segments as a setting, at All, with no "filter" word', async () => {
    await readyOnLongList();
    const group = frame().querySelector<HTMLElement>('[data-column-header] [data-header-cell="name"] [data-unit-options]');
    expect([...(group?.children ?? [])].map((segment) => segment.textContent)).toEqual(UNIT_SEGMENTS.map((segment) => segment.word));
    expect(group?.getAttribute('aria-label')).toBe(UNIT_CONTROL_LABEL);
    expect(`${group?.textContent ?? ''} ${UNIT_CONTROL_LABEL}`).not.toMatch(/filter/i);
    expect(activeUnit()).toBe('all');
    // Weight, not colour alone, marks the active segment (DESIGN.md `column-header.unitControl`).
    const weights = [...(group?.children ?? [])].map((segment) => (segment as HTMLElement).style.fontWeight);
    expect(weights).toEqual(['650', '500', '500']);
  });

  it('keeps the whole-list rank numerals and emphasis under Item classes and Bases, and shows only that unit', async () => {
    await readyOnLongList();
    grow();
    const whole = numerals();
    // A Raw Base sits in the top five, so a re-derived emphasis would mark a crafted row ranked 6.
    expect(whole.get('Raw Base 10')).toBe('3 tier 1');
    expect(whole.get('Class 14')).toBe('6 tier 2');
    const rawCount = rows().filter((row) => isRaw(row)).length;
    const craftedCount = rows().length - rawCount;
    expect(rawCount).toBeGreaterThan(0);
    expect(craftedCount).toBeGreaterThan(TOP_ROWS);
    for (const unit of ['class', 'raw'] as const) {
      pick(unit);
      expect(rows().length, unit).toBe(unit === 'raw' ? rawCount : craftedCount);
      const isRawWanted = unit === 'raw';
      expect(rows().every((row) => isRaw(row) === isRawWanted), unit).toBe(true);
      for (const [name, numeral] of numerals()) {
        expect(numeral, name).toBe(whole.get(name));
      }
    }
  });

  it('bounds the narrowed list at its own top 20, and N counts the narrowed list', async () => {
    await readyOnLongList();
    grow();
    const craftedCount = rows().filter((row) => !isRaw(row)).length;
    grow();
    pick('class');
    expect(rows()).toHaveLength(TOP_ROWS);
    expect(affordance()?.textContent).toBe(expandCopy(craftedCount - TOP_ROWS));
  });

  it('shares the grown state across unit values: a short Bases list does not reset it', async () => {
    await readyOnLongList();
    grow();
    const grownLength = rows().length;
    expect(affordance()?.textContent).toBe(COLLAPSE_COPY);
    pick('raw');
    expect(rows().length).toBeLessThanOrEqual(TOP_ROWS);
    expect(affordance()).toBeNull();
    pick('class');
    expect(affordance()?.textContent).toBe(COLLAPSE_COPY);
    pick('all');
    expect(rows()).toHaveLength(grownLength);
    expect(affordance()?.getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps open panels open: a hidden row’s panel shows again, still open, when the row returns', async () => {
    await readyOnLongList();
    const raw = rows().find((row) => isRaw(row));
    const name = raw === undefined ? '' : cellIn(raw, 'name').textContent;
    act(() => {
      raw?.click();
    });
    expect(frame().querySelectorAll('[data-expansion-panel]')).toHaveLength(1);
    pick('class');
    expect(frame().querySelectorAll('[data-expansion-panel]')).toHaveLength(0);
    pick('all');
    const back = rows().find((row) => cellIn(row, 'name').textContent === name);
    expect(back?.nextElementSibling?.matches('[data-expansion-panel]')).toBe(true);
  });

  it('is not remembered: a reload starts at All with the short list', async () => {
    await readyOnLongList();
    pick('class');
    grow();
    unmount();
    await readyOnLongList();
    expect(activeUnit()).toBe('all');
    expect(rows()).toHaveLength(TOP_ROWS);
    expect(affordance()?.getAttribute('aria-expanded')).toBe('false');
    expect(Object.keys(localStorage).some((key) => /unit/i.test(key))).toBe(false);
  });

  it('paints at All on the cold load, in the final layout, with no target yet (state 22)', () => {
    const held = gatedArtifacts();
    serveArtifacts(server, held.answers);
    mount();
    expect(activeUnit()).toBe('all');
    const inactive = [...frame().querySelectorAll<HTMLButtonElement>('[data-unit-option][data-inactive]')];
    expect(inactive).toHaveLength(2);
    expect(inactive.every((segment) => segment.disabled)).toBe(true);
    held.openAll();
  });
});

describe('a unit with no row on the list (state 50)', () => {
  it('prints one list statement under Bases, keeps the column header and its control, and draws no row', async () => {
    serveWorld(standardWorld({ tracked: [bows, staves] }));
    mount();
    await settleTo('ready');
    pick('raw');
    const statement = frame().querySelector<HTMLElement>('[data-list-statement]');
    expect(statement?.dataset['listStatement']).toBe('unit-empty');
    expect(statement?.textContent).toBe(unitEmptyCopy('raw', DEFAULT_THRESHOLD, FIRST_VISIT_CRAFTING_ITEM_LEVEL));
    expect(statement?.textContent).toBe('No base is on the list at your Payout Threshold of 0.25 div and ilvl 82.');
    expect(rows()).toHaveLength(0);
    expect(frame().querySelector('[data-column-header] [data-unit-options]')).not.toBeNull();
    pick('all');
    expect(frame().querySelector('[data-list-statement]')).toBeNull();
    expect(rows()).toHaveLength(2);
  });
});

describe('the state 50 statement against the other list statements', () => {
  it('replaces state 25 under Bases and names the live threshold', async () => {
    localStorage.setItem(THRESHOLD_STORAGE_KEY, '3');
    serveWorld(standardWorld());
    mount();
    await settleTo('ready');
    expect(frame().querySelector<HTMLElement>('[data-list-statement]')?.dataset['listStatement']).toBe('nothing-clears');
    pick('raw');
    const statement = frame().querySelector<HTMLElement>('[data-list-statement]');
    expect(statement?.dataset['listStatement']).toBe('unit-empty');
    expect(statement?.textContent).toBe(unitEmptyCopy('raw', 3, FIRST_VISIT_CRAFTING_ITEM_LEVEL));
    expect(statement?.textContent).toContain('3.00 div');
    pick('class');
    expect(frame().querySelector<HTMLElement>('[data-list-statement]')?.dataset['listStatement']).toBe('nothing-clears');
  });

  it('prints the Item classes statement on a list with no Item Class', async () => {
    serveWorld(standardWorld({ tracked: [belt] }));
    mount();
    await settleTo('ready');
    pick('class');
    const statement = frame().querySelector<HTMLElement>('[data-list-statement]');
    expect(statement?.textContent).toBe('No item class is on the list. The appendix below names any kept out of the ranking.');
    expect(rows()).toHaveLength(0);
  });
});

describe('the unit control under an uncostable recipe (state 35)', () => {
  it('shows that branch alone, in its own order, and All brings both back', async () => {
    serveWorld(standardWorld({ rates: RATES.slice(0, 2) }));
    mount();
    await settleTo('ready');
    act(() => {
      option('perfect').click();
    });
    const branches = (): string[] =>
      [...frame().querySelectorAll<HTMLElement>('[data-list-branch]')].map((branch) => branch.dataset['listBranch'] ?? '');
    expect(branches()).toEqual(['raw', 'crafted']);
    const statement = frame().querySelector('[data-list-statement]')?.textContent;
    pick('class');
    expect(branches()).toEqual(['crafted']);
    expect(rows().every((row) => !isRaw(row))).toBe(true);
    expect(frame().querySelector('[data-list-statement]')?.textContent).toBe(statement);
    pick('raw');
    expect(branches()).toEqual(['raw']);
    expect(rows().every((row) => isRaw(row))).toBe(true);
    pick('all');
    expect(branches()).toEqual(['raw', 'crafted']);
  });
});
