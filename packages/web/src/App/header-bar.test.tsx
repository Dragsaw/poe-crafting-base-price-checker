import { afterEach, describe, expect, it } from 'vitest';

import { CONTROLS_ROW_SLOTS, HEADER_GROUP_GAP, HEADER_ROW_GAP, HEADER_SLOT_WIDTHS, LEAGUE_ROW_SLOTS, type HeaderSlot } from '../frame/HeaderBar';
import { LEVEL_LABEL } from '../level/LevelToggle';
import { RECIPES } from '../recipe/craft-recipe/test-support';
import { ROW_SLOT_COUNT } from '../frame/RowSlots';
import { gatedArtifacts, serveArtifacts, TEST_LEAGUE, VALID_BODIES } from '../test-support/artifact-server';
import { cssNumber } from '../test-support/css-number';
import { rgb, settleTo, unmount } from '../test-support/dom';
import { colors, headerControls, px, spacing, typeRoles } from '../theme/tokens';
import { frame, mount, server } from './test-support';

afterEach(unmount);

/** DESIGN.md, Layout & Spacing: the target monitor's frame width. */
const TARGET_FRAME_WIDTH = 1063;

/** The threshold slot alone may give width, should the controls row ever run short. */
const THRESHOLD_SLOT_SHRINK_FLEX = '0 1 auto';

function headerBar(): HTMLElement {
  const found = frame().querySelector<HTMLElement>(':scope > [data-header-bar]');
  if (found === null) {
    throw new Error('no header bar rendered');
  }
  return found;
}

function headerRow(name: 'league-row' | 'controls-row'): HTMLElement {
  const found = headerBar().querySelector<HTMLElement>(`:scope > [data-${name}]`);
  if (found === null) {
    throw new Error(`no ${name} rendered`);
  }
  return found;
}

function controlsRow(): HTMLElement {
  return headerRow('controls-row');
}

const SLOT_ORDER: readonly HeaderSlot[] = ['recipe', 'level', 'threshold', 'filter', 'sync'];

/** Every slot, in the order recipe, level, threshold, filter, sync, whichever row holds it. */
function slots(): HTMLElement[] {
  return SLOT_ORDER.flatMap((slot) => [...headerBar().querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`)]);
}

function slotNames(row: HTMLElement): (string | undefined)[] {
  return [...row.querySelectorAll<HTMLElement>(':scope > [data-slot]')].map((slot) => slot.dataset['slot']);
}

describe('the header bar', () => {
  it('is pinned at the top: sticky, the header height, on the ground over a line-strong rule', async () => {
    serveArtifacts(server);
    mount();
    await settleTo('ready');
    const style = headerBar().style;
    expect(style.position).toBe('sticky');
    expect(style.top).toBe('0px');
    expect(style.height).toBe(spacing['header-height']);
    expect(style.background).toBe(rgb(colors.ground));
    expect(style.borderBottom).toBe(`1px solid ${rgb(colors['line-strong'])}`);
    expect(frame().querySelectorAll('[style*="sticky"]')).toHaveLength(1);
  });

  it('lays two rows with no title: the league and the two actions, then the settings, right-aligned, never wrapping', async () => {
    serveArtifacts(server, { recipes: { kind: 'json', body: { schemaVersion: '1.0.0', recipes: RECIPES } } });
    mount();
    await settleTo('ready');
    const style = headerBar().style;
    expect(style.display).toBe('flex');
    expect(style.flexDirection).toBe('column');
    expect(style.gap).toBe(px(HEADER_ROW_GAP));
    expect(style.whiteSpace).toBe('nowrap');
    expect([...headerBar().children].map((row) => Object.keys((row as HTMLElement).dataset))).toEqual([['leagueRow'], ['controlsRow']]);
    expect(headerBar().querySelector('h1, [data-brand]')).toBeNull();
    const leagueRow = headerRow('league-row');
    expect(leagueRow.firstElementChild?.hasAttribute('data-league')).toBe(true);
    expect(slotNames(leagueRow)).toEqual([...LEAGUE_ROW_SLOTS]);
    expect(slotNames(leagueRow)).toEqual(['filter', 'sync']);
    expect(slotNames(controlsRow())).toEqual([...CONTROLS_ROW_SLOTS]);
    expect(slotNames(controlsRow())).toEqual(['recipe', 'level', 'threshold']);
    for (const row of [leagueRow.style, controlsRow().style]) {
      expect(row.display).toBe('flex');
      expect(row.flexWrap).toBe('nowrap');
      expect(row.gap).toBe(px(HEADER_GROUP_GAP));
    }
    expect(controlsRow().style.justifyContent).toBe('flex-end');
    // The league takes the league row's free width, so the actions sit at its right end.
    const league = headerBar().querySelector<HTMLElement>('[data-league]');
    expect(league?.style.flex).toBe('1 1 auto');
    expect(league?.style.minWidth).toBe('0px');
    // A filled slot sizes to its control.
    const [recipe, level, threshold, filter, sync] = slots();
    for (const slot of [recipe, level]) {
      expect(slot?.style.flex).toBe('0 0 auto');
      expect(slot?.style.width).toBe('');
    }
    expect(threshold?.style.flex).toBe(THRESHOLD_SLOT_SHRINK_FLEX);
    expect(threshold?.style.width).toBe('');
    // The filter and sync slots hold their reserved widths with the button at the start.
    for (const [slot, width] of [
      [filter, HEADER_SLOT_WIDTHS.filter],
      [sync, HEADER_SLOT_WIDTHS.sync],
    ] as const) {
      expect(slot?.style.flex).toBe(`0 0 ${px(width)}`);
      expect(slot?.style.width).toBe(px(width));
      expect(slot?.style.justifyContent).toBe('');
    }
    for (const slot of slots()) {
      expect(slot.childElementCount).toBe(1);
    }
  });

  // DESIGN.md, *The header's width budget*: each row, every slot at its reserved width, fits with a full slider.
  it.each([
    ['the target frame', TARGET_FRAME_WIDTH],
    ['content-min', cssNumber(spacing['content-min'])],
  ])('fits both rows with a full slider at %s', (_frame, frameWidth) => {
    const inner = frameWidth - 2 * cssNumber(spacing.gutter);
    const reserved = (row: readonly HeaderSlot[]): number =>
      row.reduce((sum, slot) => sum + HEADER_SLOT_WIDTHS[slot], 0) + (row.length - 1) * HEADER_GROUP_GAP;
    expect(reserved(CONTROLS_ROW_SLOTS)).toBe(686);
    expect(reserved(LEAGUE_ROW_SLOTS)).toBe(224);
    expect(reserved(CONTROLS_ROW_SLOTS)).toBeLessThanOrEqual(inner);
    // The league keeps room for the frozen label of `Conquerors of Wraeclast`, measured at 387px.
    expect(inner - reserved(LEAGUE_ROW_SLOTS) - HEADER_GROUP_GAP).toBeGreaterThan(387);
    expect(headerControls.sliderWidth).toBe(75);
    // The sync slot holds `Synced 365d ago ▾`, measured at 136.1px.
    expect(HEADER_SLOT_WIDTHS.sync).toBeGreaterThanOrEqual(137);
  });

  it('prints the league alone on its row, in the eyebrow role, with no title and no dek', async () => {
    serveArtifacts(server);
    mount();
    await settleTo('ready');
    const league = headerBar().querySelector<HTMLElement>('[data-league]');
    expect(league?.textContent).toBe(TEST_LEAGUE);
    expect(league?.style.color).toBe(rgb(colors['text-secondary']));
    expect(league?.style.textTransform).toBe('uppercase');
    expect(league?.style.fontSize).toBe(typeRoles.eyebrow.fontSize);
    expect(headerBar().querySelector('h1, p')).toBeNull();
  });

  it('cuts a long league with an ellipsis, and the empty recipe slot keeps its reserved width', async () => {
    const league = 'Forbidden Rites of the Very Long Hardcore Solo Self-Found Event League Name';
    serveArtifacts(server, { config: { kind: 'json', body: { ...(VALID_BODIES.config as object), league } } });
    mount();
    await settleTo('ready');
    const row = headerBar().querySelector<HTMLElement>('[data-league]');
    expect(row?.textContent).toBe(league);
    expect(row?.style.overflow).toBe('hidden');
    expect(row?.style.textOverflow).toBe('ellipsis');
    const [recipe, level, threshold, filter, sync] = slots();
    expect(recipe?.style.flex).toBe(`0 0 ${px(HEADER_SLOT_WIDTHS.recipe)}`);
    expect([level?.style.flex, threshold?.style.flex, filter?.style.flex, sync?.style.flex]).toEqual([
      '0 0 auto',
      THRESHOLD_SLOT_SHRINK_FLEX,
      `0 0 ${px(HEADER_SLOT_WIDTHS.filter)}`,
      `0 0 ${px(HEADER_SLOT_WIDTHS.sync)}`,
    ]);
  });

  it('holds the recipe toggle, the level toggle, the threshold control, the filter button and the sync button in its slots, with no band under it', async () => {
    serveArtifacts(server, { recipes: { kind: 'json', body: { schemaVersion: '1.0.0', recipes: RECIPES } } });
    mount();
    await settleTo('ready');
    const [recipe, level, threshold, filter, sync] = slots();
    expect(recipe?.querySelector('[data-craft-recipe]')).not.toBeNull();
    expect(level?.querySelector('[data-level-toggle]')?.textContent).toBe(`${LEVEL_LABEL}7982`);
    expect(threshold?.querySelector('[data-payout-threshold]')).not.toBeNull();
    expect(filter?.querySelector('[data-filter-button]')).not.toBeNull();
    expect(sync?.querySelector('[data-sync-button]')).not.toBeNull();
    expect(frame().querySelector('[data-interim-controls], [data-trust-strip], [data-asking-price-line]')).toBeNull();
    expect(headerBar().nextElementSibling?.hasAttribute('data-ranked-list')).toBe(true);
    // No tooltip hangs on a header control (Interaction 8).
    expect(headerBar().querySelector('[title], [data-ev-tooltip], [data-mark-tooltip]')).toBeNull();
  });

  it.each([
    ['recipes.json holds no recipe', { kind: 'json', body: { schemaVersion: '1.0.0', recipes: [] } }],
    ['recipes.json is absent', { kind: 'status', status: 404 }],
  ] as const)('holds the same empty recipe slot when %s (state 43)', async (_case, recipes) => {
    serveArtifacts(server, { recipes });
    mount();
    await settleTo('ready');
    const [recipe] = slots();
    expect(recipe?.style.flex).toBe(`0 0 ${px(HEADER_SLOT_WIDTHS.recipe)}`);
    expect(recipe?.style.width).toBe(px(HEADER_SLOT_WIDTHS.recipe));
    expect(recipe?.childElementCount).toBe(0);
    expect(controlsRow().style.flexWrap).toBe('nowrap');
  });

  it.each([
    ['refused', { tracked: { kind: 'status', status: 404 } }],
    ['failed', { config: { kind: 'network-error' } }],
  ] as const)('is absent from the %s failure screen, which sits on the dark ground', async (outcome, answers) => {
    serveArtifacts(server, answers);
    mount();
    await settleTo(outcome);
    expect(frame().querySelector('[data-header-bar], [data-interim-controls]')).toBeNull();
    expect(frame().style.background).toBe(rgb(colors.ground));
  });

  it('runs under the one forced dark colour scheme', async () => {
    serveArtifacts(server);
    mount();
    await settleTo('ready');
    expect(document.documentElement.dataset['mantineColorScheme']).toBe('dark');
  });
});

/** The level, threshold and action slots' sizes, which decide where the threshold control sits. */
function sizes(): string[] {
  return slots()
    .slice(1)
    .map((slot) => `${slot.style.flex}|${slot.style.width}`);
}

describe('the cold load (state 22)', () => {
  it('paints the bar with a blank league row, the column header and twenty flat surface bars at once', () => {
    const held = gatedArtifacts();
    serveArtifacts(server, held.answers);
    mount();
    expect(frame().getAttribute('aria-busy')).toBe('true');
    // A no-break space holds the league row's height, so nothing moves at ready.
    expect(headerBar().querySelector('[data-league]')?.textContent).toBe('\u{A0}');
    expect(headerBar().querySelector('h1')).toBeNull();
    expect(slots()).toHaveLength(5);
    // While pending only the level and threshold controls are live; the empty slots hold their reserved widths.
    const [recipe, level, threshold, filter, sync] = slots();
    expect(level?.querySelector('[data-level-toggle]')).not.toBeNull();
    expect(level?.style.flex).toBe('0 0 auto');
    expect(recipe?.style.width).toBe(px(HEADER_SLOT_WIDTHS.recipe));
    expect(filter?.style.width).toBe(px(HEADER_SLOT_WIDTHS.filter));
    expect(filter?.childElementCount).toBe(0);
    expect(sync?.style.width).toBe(px(HEADER_SLOT_WIDTHS.sync));
    expect(threshold?.style.flex).toBe(THRESHOLD_SLOT_SHRINK_FLEX);
    expect(frame().querySelector('[data-column-header]')).not.toBeNull();
    const rows = frame().querySelectorAll<HTMLElement>('[data-row-slot]');
    expect(rows).toHaveLength(ROW_SLOT_COUNT);
    const bars = [...frame().querySelectorAll<HTMLElement>('[data-row-slot] [data-cell] > div')];
    expect(bars.length).toBeGreaterThanOrEqual(ROW_SLOT_COUNT);
    for (const bar of bars) {
      expect(bar.style.height).toBe('10px');
      expect(bar.style.background).toBe(rgb(colors.surface));
      expect(bar.style.animation).toBe('');
      expect(bar.style.transition).toBe('');
    }
    held.openAll();
  });

  it('keeps the same bar into ready and fills the league row in the one transition', async () => {
    const held = gatedArtifacts();
    serveArtifacts(server, held.answers);
    mount();
    const pendingBar = headerBar();
    const pendingSizes = sizes();
    held.openAll();
    await settleTo('ready');
    expect(headerBar()).toBe(pendingBar);
    // The threshold and later slots keep their sizes, so the threshold control does not move.
    expect(sizes()).toEqual(pendingSizes);
    expect(headerBar().querySelector('[data-league]')?.textContent).toBe(TEST_LEAGUE);
    expect(frame().querySelectorAll('[data-row-slot]')).toHaveLength(0);
  });
});
