import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { bodiesWith, hoursBefore, priced, rawEntry, unpriced } from '../test-support/list-fixtures';
import { serveArtifacts, TEST_LEAGUE } from '../test-support/artifact-server';
import { ARTIFACT_ORDER } from '../load/artifacts';
import { rgb, settleTo, unmount } from '../test-support/dom';
import { pastDebounce, typeInto } from '../test-support/threshold-input';
import { MISSING_FIGURE } from '../list/row/ExpectedValueCell';
import { FIXED_ROW_REASONS, NO_LISTINGS_LINE, VERDICT_WORDS } from '../list/row/trust-words';
import { absenceLine } from '../frame/trust-copy';
import { honestEmptyCopy, nothingClearsCopy } from '../list/list-statement';
import { colors, typeRoles } from '../theme/tokens';
import { RECIPE_COST_UNIT } from '../recipe/CraftRecipe';
import { server, mount, frame, payoutField, toggleReport, unitNames } from './test-support';
import { JOINER } from '../shared/text';

afterEach(unmount);

function serveBodies(bodies: ReturnType<typeof bodiesWith>): ReturnType<typeof serveArtifacts> {
  return serveArtifacts(server, {
    tracked: { kind: 'json', body: bodies.tracked },
    dataset: { kind: 'json', body: bodies.dataset },
  });
}

function statement(): HTMLElement | null {
  return frame().querySelector<HTMLElement>('[data-list-statement]');
}

function statements(): (readonly [string | undefined, string])[] {
  return Array.from(frame().querySelectorAll<HTMLElement>('[data-list-statement]'), (node) => [node.dataset['listStatement'], node.textContent]);
}

function leagueRow(): string | undefined {
  return frame().querySelector('[data-header-bar] [data-league]')?.textContent ?? undefined;
}

function numerals(): string[] {
  return Array.from(frame().querySelectorAll('[data-ranked-row] [data-cell="rank"]'), (node) => node.textContent ?? '');
}

function eventCells(): string[] {
  return Array.from(frame().querySelectorAll('[data-ranked-row] [data-cell="ev"]'), (node) => node.textContent ?? '');
}

function expectChromeAround(): void {
  for (const attribute of ['data-unrankable-appendix', 'data-footer-legend']) {
    expect(frame().querySelector(`[${attribute}]`), attribute).not.toBeNull();
  }
}

describe('the list statement', () => {
  afterEach(() => {
    localStorage.clear();
  });

  // Matrix: league reset, state 51.
  it('ranks a league reset on the old prices under the frozen label, with the frozen statement alone', async () => {
    const belt = rawEntry('Wide Belt');
    const ring = rawEntry('Coral Ring');
    const amulet = rawEntry('Gold Amulet');
    serveBodies(
      bodiesWith(
        [belt, ring, amulet],
        [
          priced(belt, 1.5, '2026-09-01T10:00:00Z', { league: 'Standard' }),
          priced(ring, 0.8, '2026-09-03T10:00:00Z', { league: 'Standard' }),
          priced(amulet, 2, '2026-09-02T10:00:00Z', { league: 'Standard' }),
        ],
      ),
    );
    mount();
    await settleTo('ready');
    expect(leagueRow()).toBe('Frozen prices · Standard · 2026-09-03');
    expect(statements()).toEqual([['frozen-prices', `No prices from ${TEST_LEAGUE} yet. These are the last prices from Standard.`]]);
    expect(unitNames()).toEqual(['Gold Amulet', 'Wide Belt', 'Coral Ring']);
    expect(numerals()).toEqual(['1', '2', '3']);
    expect(eventCells()).toEqual(['2.00', '1.50', '0.80']);
    expectChromeAround();
  });

  // Matrix: no price in any league, state 23.
  it('lists a dataset with no price in canonical order, with no numerals, a dash in every EV cell and the canonical statement', async () => {
    serveBodies(bodiesWith([rawEntry('Wide Belt'), rawEntry('Coral Ring'), rawEntry('Gold Amulet')], []));
    mount();
    await settleTo('ready');
    expect(leagueRow()).toBe(TEST_LEAGUE);
    expect(statement()?.dataset['listStatement']).toBe('honest-empty');
    expect(statement()?.textContent).toBe(honestEmptyCopy(TEST_LEAGUE));
    // One line under the header bar, above the column header, in the label role and text-secondary.
    expect(statement()?.previousElementSibling?.hasAttribute('data-header-bar')).toBe(true);
    expect(statement()?.nextElementSibling?.querySelector('[data-column-header]')).not.toBeNull();
    expect(statement()?.style.fontSize).toBe(typeRoles.label.fontSize);
    expect(statement()?.style.color).toBe(rgb(colors['text-secondary']));
    // State 23 names no cause.
    expect(statement()?.textContent).not.toMatch(/broken|reset|sync/i);
    // Canonical key order: for three iLvl-82 raw bases, the base type ids in order.
    expect(unitNames()).toEqual(['Coral Ring', 'Gold Amulet', 'Wide Belt']);
    expect(numerals()).toEqual(['', '', '']);
    expect(eventCells()).toEqual([MISSING_FIGURE, MISSING_FIGURE, MISSING_FIGURE]);
    // No figure, anywhere on the list.
    expect(frame().querySelector('[data-ranked-list]')?.textContent).not.toMatch(/\d\.\d\d/);

    const first = frame().querySelector<HTMLElement>('[data-ranked-row]');
    act(() => {
      first?.click();
    });
    expect(frame().querySelector('[data-expansion-panel] [data-cell="trust"]')?.textContent).toBe(
      [VERDICT_WORDS.pending, FIXED_ROW_REASONS['never-synced']].join(JOINER),
    );
    expectChromeAround();
  });

  // Matrix: mixed reset, state 51. A `no-listings` result of the active league does not end the old prices.
  it('ranks a mixed reset on the old prices under the frozen label, the no-listings row after them', async () => {
    const belt = rawEntry('Wide Belt');
    const ring = rawEntry('Coral Ring');
    const amulet = rawEntry('Gold Amulet');
    serveBodies(
      bodiesWith(
        [belt, ring, amulet],
        [
          priced(belt, 1.5, '2026-09-03T10:00:00Z', { league: 'Standard' }),
          priced(ring, 0.8, '2026-09-01T10:00:00Z', { league: 'Standard' }),
          unpriced(amulet, { state: 'no-listings' }, hoursBefore(Date.now(), 2)),
        ],
      ),
    );
    mount();
    await settleTo('ready');
    expect(leagueRow()).toBe('Frozen prices · Standard · 2026-09-03');
    expect(statements()).toEqual([['frozen-prices', `No prices from ${TEST_LEAGUE} yet. These are the last prices from Standard.`]]);
    expect(unitNames()).toEqual(['Wide Belt', 'Coral Ring', 'Gold Amulet']);
    expect(numerals()).toEqual(['1', '2', '']);
    expect(eventCells()).toEqual(['1.50', '0.80', MISSING_FIGURE]);
  });

  // Matrix: no price in any league, one entry already tried.
  it('lists no-listings and never-synced entries in canonical order across both unpriced groups, a dash in every EV cell', async () => {
    const now = Date.now();
    const belt = rawEntry('Wide Belt');
    const ring = rawEntry('Coral Ring');
    const amulet = rawEntry('Gold Amulet');
    serveBodies(
      bodiesWith(
        [belt, ring, amulet],
        [
          unpriced(amulet, { state: 'no-listings' }, hoursBefore(now, 2)),
        ],
      ),
    );
    mount();
    await settleTo('ready');
    expect(statement()?.dataset['listStatement']).toBe('honest-empty');
    expect(statement()?.textContent).toBe(honestEmptyCopy(TEST_LEAGUE));
    // Canonical key order across the groups, not no-listings first.
    expect(unitNames()).toEqual(['Coral Ring', 'Gold Amulet', 'Wide Belt']);
    expect(numerals()).toEqual(['', '', '']);
    expect(eventCells()).toEqual([MISSING_FIGURE, MISSING_FIGURE, MISSING_FIGURE]);
    expect(frame().querySelector('[data-ranked-list]')?.textContent).not.toMatch(/\d\.\d\d/);

    // The no-listings row's expansion keeps its own reason, on the attempt's clock.
    const amuletRow = frame().querySelectorAll<HTMLElement>('[data-ranked-row]')[1];
    act(() => {
      amuletRow?.click();
    });
    const panel = frame().querySelector('[data-expansion-panel]');
    expect(panel?.querySelector('[data-cell="trust"]')?.textContent).toContain(NO_LISTINGS_LINE);
    expect(panel?.querySelector('[data-cell="price"]')?.textContent).toBe(MISSING_FIGURE);
  });

  // Matrix: partial refresh.
  it('ranks a partial refresh normally, with no statement', async () => {
    const now = Date.now();
    const belt = rawEntry('Wide Belt');
    const ring = rawEntry('Coral Ring');
    serveBodies(
      bodiesWith(
        [belt, ring],
        [priced(belt, 1.5, hoursBefore(now, 1)), priced(ring, 0.8, hoursBefore(now, 30 * 24), { league: 'Standard' })],
      ),
    );
    mount();
    await settleTo('ready');
    expect(statement()).toBeNull();
    expect(unitNames()).toEqual(['Wide Belt', 'Coral Ring']);
    expect(numerals()).toEqual(['1', '']);
    expect(eventCells()).toEqual(['1.50', MISSING_FIGURE]);
    expect(frame().textContent).not.toMatch(/stale/i);
    expectChromeAround();
  });

  // Matrix: nothing clears, then threshold lowered.
  it('states that nothing clears 2.50, keeps the trail rows, and drops the statement once a row clears', async () => {
    const now = Date.now();
    const belt = rawEntry('Wide Belt');
    const ring = rawEntry('Coral Ring');
    const never = rawEntry('Lost Belt');
    const requests = serveBodies(
      bodiesWith([belt, ring, never], [priced(belt, 1.5, hoursBefore(now, 1)), priced(ring, 0.8, hoursBefore(now, 1))]),
    );
    mount();
    await settleTo('ready');
    expect(statement()).toBeNull();

    typeInto(payoutField(), '2.5');
    await pastDebounce();
    expect(statement()?.dataset['listStatement']).toBe('nothing-clears');
    expect(statement()?.textContent).toBe(nothingClearsCopy(2.5));
    expect(statement()?.textContent).toContain('2.50');
    expect(statement()?.previousElementSibling?.hasAttribute('data-header-bar')).toBe(true);
    // Not a money-slot phrase: the trail row keeps its own phrase, as it was.
    expect(unitNames()).toEqual(['Lost Belt']);
    expect(eventCells()).toEqual([MISSING_FIGURE]);
    expectChromeAround();

    typeInto(payoutField(), '1');
    await pastDebounce();
    expect(statement()).toBeNull();
    expect(unitNames()).toEqual(['Wide Belt', 'Lost Belt']);
    expect(numerals()).toEqual(['1', '']);
    expect(requests).toHaveLength(ARTIFACT_ORDER.length);
  });

  it('prints no recipes.json absence line on the frozen data fixture, and the control prints its two recipes', async () => {
    const committed = import.meta.glob<unknown>('../../../../test/fixtures/frozen-data/{dataset,tracked,recipes}.json', {
      eager: true,
      import: 'default',
    });
    const recipes = committed['../../../../test/fixtures/frozen-data/recipes.json'];
    serveArtifacts(server, {
      tracked: { kind: 'json', body: committed['../../../../test/fixtures/frozen-data/tracked.json'] },
      dataset: { kind: 'json', body: committed['../../../../test/fixtures/frozen-data/dataset.json'] },
      recipes: { kind: 'json', body: recipes },
    });
    mount();
    await settleTo('ready');
    expect((recipes as { readonly recipes: readonly unknown[] }).recipes).toHaveLength(2);
    expect(frame().querySelector('[data-recipe-options]')?.textContent).toBe('greaterperfect');
    // The committed dataset now has an orb rate: the first visit's `perfect` cost line is a figure, not the no-figure one.
    expect(frame().querySelector('[data-recipe-cost]')?.textContent).toBe(`0.26 ${RECIPE_COST_UNIT}`);
    expect(frame().textContent).not.toContain('recipes.json');
    toggleReport();
    expect(frame().textContent).not.toContain(absenceLine('recipes'));
    expect(statement()).toBeNull();
    expect(frame().textContent).not.toContain('not ranked yet');
  });
});
