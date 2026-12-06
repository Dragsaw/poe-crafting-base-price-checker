import { parseSettingsLine } from '@poe/contracts';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { filterLead } from '../pick-up-filter/filter-copy';
import { GENERATED_FILE_NAME } from '../pick-up-filter/filter-name';
import { option, RATES } from '../recipe/craft-recipe/test-support';
import { FIRST_VISIT_CRAFTING_ITEM_LEVEL } from '../shared/product';
import { flush, unmount } from '../test-support/dom';
import { hoursBefore, priced, rawEntry } from '../test-support/list-fixtures';
import { blur, pastDebounce, typeInto } from '../test-support/threshold-input';
import {
  afterSettingsLine,
  blocksOf,
  byCodeUnit,
  captureDownloads,
  downloadedText,
  clickOn,
  downloadAction,
  enterName,
  expectedFilterText,
  filterButton,
  filterModal,
  inModal,
  openFilterModal,
  pickUpWorld,
  ready,
  stateLine,
} from './pick-up-filter-support';
import { frame, payoutField } from './test-support';

afterEach(() => {
  unmount();
  vi.restoreAllMocks();
  localStorage.clear();
});

// FR-36 by hand for `pickUpWorld()` at threshold 0.25. Wide Belt and Gold Amulet take `rawEntry`'s default Amulets
// class, which has no crafted entry, so no EV: both sell raw. Under greater, Bows EV is above Recurve Bow's 0.3.
const SELL_RAW_AMULETS = ['Wide Belt: Rarity Normal, ItemLevel >= 82 → sell-raw', 'Gold Amulet: Rarity Normal, ItemLevel >= 82 → sell-raw'];
const STANDARD_UNDER_GREATER = [
  'Recurve Bow: Rarity Normal, ItemLevel >= 82 → craft',
  'Recurve Bow: Rarity Magic, ItemLevel >= 82, UnidentifiedItemTier >= 4 → check-rolls',
  ...SELL_RAW_AMULETS,
].toSorted(byCodeUnit);

describe('the purposes in the downloaded file', () => {
  it.each([
    ['state 35 (uncostable recipe)', pickUpWorld({ rates: RATES.slice(0, 2) }), 'perfect'],
    ['state 43 (no published recipe)', pickUpWorld({ recipes: [] }), undefined],
  ] as const)('%s: no class has EV, so every priced base is sell raw and nothing is craft or check the rolls', async (_state, world, recipe) => {
    const text = await downloadedText(world, recipe);
    expect(blocksOf(text)).toEqual(['Recurve Bow: Rarity Normal, ItemLevel >= 82 → sell-raw', ...SELL_RAW_AMULETS].toSorted(byCodeUnit));
    // State 43 has no active recipe, so no Settings Line; state 35's recipe is active though uncostable.
    expect(text.split('\n').filter((line) => line.startsWith('#')).map((line) => parseSettingsLine(line).ok)).toEqual(recipe === undefined ? [] : [true]);
  });

  it('a base at two floors: the lower floor stops below the higher one, and each floor keeps its own purpose', async () => {
    // Recurve Bow at 75 sells for 5, above Bows EV, so its white drop is sell raw; at 82 it stays craft.
    const lower = rawEntry('Recurve Bow', 75, { categoryId: 'weapon.bow', className: 'Bows' });
    const world = pickUpWorld();
    const text = await downloadedText({ ...world, tracked: [...world.tracked, lower], dataset: [...world.dataset, priced(lower, 5, hoursBefore(Date.now(), 1))] });
    expect(blocksOf(text)).toEqual(
      [
        'Recurve Bow: Rarity Normal, ItemLevel >= 75, ItemLevel <= 81 → sell-raw',
        'Recurve Bow: Rarity Magic, ItemLevel >= 75, ItemLevel <= 81, UnidentifiedItemTier >= 4 → check-rolls',
        'Recurve Bow: Rarity Normal, ItemLevel >= 82 → craft',
        'Recurve Bow: Rarity Magic, ItemLevel >= 82, UnidentifiedItemTier >= 4 → check-rolls',
        ...SELL_RAW_AMULETS,
      ].toSorted(byCodeUnit),
    );
  });
});

describe('the download', () => {
  it('AC: hands the browser the filter of the ranking on screen as crafting-bases.filter, with no request, then closes with no confirmation', async () => {
    const capture = captureDownloads();
    await ready();
    const expected = await expectedFilterText(0.25, 'greater', 'My.filter');
    const fetches = vi.spyOn(globalThis, 'fetch');
    const page = frame().outerHTML;
    openFilterModal();
    enterName('My');
    clickOn(downloadAction());
    const [download] = capture.downloads;
    expect(capture.downloads).toHaveLength(1);
    expect(download?.download).toBe(GENERATED_FILE_NAME);
    const text = await download?.text;
    expect(text).toBe(expected);
    expect(parseSettingsLine(text?.split('\n', 1)[0] ?? '')).toEqual({
      ok: true,
      settings: { threshold: 0.25, recipeId: 'greater', craftingItemLevel: FIRST_VISIT_CRAFTING_ITEM_LEVEL },
    });
    expect(blocksOf(text ?? '')).toEqual(STANDARD_UNDER_GREATER);
    expect(text?.endsWith('Import "My.filter"\n')).toBe(true);
    expect(capture.revoked).toEqual([]);
    await flush();
    expect(capture.revoked).toEqual([download?.href]);
    expect(filterModal()).toBeNull();
    expect(frame().outerHTML).toBe(page);
    expect(fetches).not.toHaveBeenCalled();
  });

  // VG-2: jsdom has no save picker, so a feature-detected picker branch would pass every other test (AD-15, AD-31).
  it('saves through the Blob download and never calls a save picker the browser offers', async () => {
    const picker = vi.fn();
    vi.stubGlobal('showSaveFilePicker', picker);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const capture = captureDownloads();
    await ready();
    openFilterModal();
    enterName('My');
    clickOn(downloadAction());
    expect(capture.downloads).toHaveLength(1);
    expect(capture.downloads[0]?.download).toBe(GENERATED_FILE_NAME);
    await flush();
    expect(picker).not.toHaveBeenCalled();
  });

  it('AC: a threshold change after a download marks nothing out of date, and the next download uses the new ranking', async () => {
    const capture = captureDownloads();
    await ready();
    const before = await expectedFilterText(0.25, 'greater', 'My.filter');
    const after = await expectedFilterText(0.35, 'greater', 'My.filter');
    expect(afterSettingsLine(after)).not.toBe(afterSettingsLine(before));
    openFilterModal();
    enterName('My.filter');
    clickOn(downloadAction());
    const button = filterButton().outerHTML;
    typeInto(payoutField(), '0.35');
    await pastDebounce();
    blur(payoutField());
    expect(filterButton().outerHTML).toBe(button);
    openFilterModal();
    expect(inModal('[data-filter-lead]').textContent).toBe(filterLead(0.35, 'greater', FIRST_VISIT_CRAFTING_ITEM_LEVEL));
    clickOn(downloadAction());
    expect(await Promise.all(capture.downloads.map(async (download) => download.text))).toEqual([before, after]);
  });

  it('AC: a recipe change after a download marks nothing out of date, and the next download uses the new ranking', async () => {
    // greater: Staves EV 0.97 > 0.5, so craft; perfect (costable): Staves EV 0.20 < 0.5, so sell raw.
    const staff = rawEntry('Gnarled Quarterstaff', 82, { categoryId: 'weapon.staff', className: 'Staves' });
    const world = pickUpWorld();
    const capture = captureDownloads();
    await ready({ ...world, tracked: [...world.tracked, staff], dataset: [...world.dataset, priced(staff, 0.5, hoursBefore(Date.now(), 1))] });
    const greater = await expectedFilterText(0.25, 'greater', 'My.filter');
    const perfect = await expectedFilterText(0.25, 'perfect', 'My.filter');
    expect(afterSettingsLine(perfect)).not.toBe(afterSettingsLine(greater));
    openFilterModal();
    enterName('My');
    clickOn(downloadAction());
    const button = filterButton().outerHTML;
    clickOn(option('perfect'));
    expect(filterButton().outerHTML).toBe(button);
    openFilterModal();
    expect(inModal('[data-filter-lead]').textContent).toBe(filterLead(0.25, 'perfect', FIRST_VISIT_CRAFTING_ITEM_LEVEL));
    expect(stateLine()).toBeUndefined();
    clickOn(downloadAction());
    expect(await Promise.all(capture.downloads.map(async (download) => download.text))).toEqual([greater, perfect]);
  });
});
