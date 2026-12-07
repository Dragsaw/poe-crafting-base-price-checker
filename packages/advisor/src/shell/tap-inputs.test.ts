import { readFile } from 'node:fs/promises';
import nodePath from 'node:path';

import type { HttpPort } from '@poe/contracts';
import { describe, expect, it, vi } from 'vitest';

import { buildAdvisorIndices } from '../domain/sell-index.ts';
import type { SettingsLineState } from '../domain/settings-line-state.ts';
import { createLocalDataHolder } from './local-data/local-data-holder.ts';
import { createSettingsLineReader } from './settings-line/settings-line-reader.ts';
import type { TapPorts } from './tap-handler.ts';
import { FakeClock } from './test-support/fake-clock.ts';
import { FakeSettingsFile } from './test-support/fake-settings-file.ts';
import { JSON_NULL } from './test-support/json-null.ts';
import { fixedLocalData, fixedSettings, localDataAt, PRESENT_SETTINGS, PUBLISHED_AT, validBodies } from './test-support/local-data-fixtures.ts';
import { A_DOWN, A_UP, CTRL_DOWN, ITEM_TEXT, rig } from './test-support/tap-rig.ts';
import { hybridEntry, localDataWith, priced } from './test-support/verdict-fixtures.ts';
import { ERROR_MAX, formatTapRecord, ITEM_TEXT_MAX, TapRecordSchema } from './tap-record.ts';

describe("the tap's inputs: Local Data and the Settings Line (E02-REQ-16, E02-REQ-17)", () => {
  const TEXT = { writes: [{ at: 1030, text: ITEM_TEXT }] } as const;

  it.each([
    { label: 'no Local Data', localData: fixedLocalData(undefined), settings: PRESENT_SETTINGS, outcome: 'no-local-data' },
    { label: 'no Local Data and no Settings Line', localData: fixedLocalData(undefined), settings: { kind: 'absent' }, outcome: 'no-local-data' },
    { label: 'no Settings Line', localData: fixedLocalData(localDataAt()), settings: { kind: 'absent' }, outcome: 'no-settings-line' },
    { label: 'an unreadable Settings Line', localData: fixedLocalData(localDataAt()), settings: { kind: 'unreadable' }, outcome: 'settings-line-unreadable' },
    { label: 'both present', localData: fixedLocalData(localDataAt()), settings: PRESENT_SETTINGS, outcome: 'vendor' },
  ] satisfies { label: string; localData: TapPorts['localData']; settings: SettingsLineState; outcome: string }[])('ends a tap with text and $label in $outcome', async ({ localData, settings, outcome }) => {
    const { feed, records, shows } = rig({ ...TEXT, localData, settings: fixedSettings(settings) });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]?.outcome).toBe(outcome);
    expect(shows().map((call) => call.content)).toEqual([outcome === 'vendor' ? { kind: 'verdict', verdict: 'vendor', stale: false } : { kind: 'no-verdict', cause: outcome, stale: false }]);
  });

  it('keeps *no item text* first when the copy brought no text', async () => {
    const { feed, records } = rig({ localData: fixedLocalData(undefined), settings: fixedSettings({ kind: 'absent' }) });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'no-item-text', localData: JSON_NULL, settings: 'absent' });
  });

  it('records an unreadable line and no Local Data when the ports throw', async () => {
    const { feed, records } = rig({
      ...TEXT,
      localData: {
        current() {
          throw new Error('broken');
        },
      },
      settings: { read: () => Promise.reject(new Error('EACCES')) },
    });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'no-local-data', localData: JSON_NULL, settings: 'unreadable' });
  });

  it('ends a read that passes 50 ms as *Settings Line unreadable* and logs it as timed out', async () => {
    const { feed, records, shows } = rig({ writes: [{ at: 1060, text: ITEM_TEXT }], settings: { read: () => new Promise(() => {}) } });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'settings-line-unreadable', settings: 'timed-out' });
    expect(shows()).toHaveLength(1);
  });

  it('holds a Badge whose text came first only until the read bound, never longer', async () => {
    const { clock, feed, handle, records, shows } = rig({ ...TEXT, settings: { read: () => new Promise(() => {}) } });
    await feed(CTRL_DOWN);
    const tap = handle(A_DOWN);
    await vi.waitFor(() => {
      expect(clock.now()).toBeGreaterThanOrEqual(1030);
    });
    expect(shows()).toHaveLength(0);
    clock.advance(1050 - clock.now());
    await tap;
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'no-verdict', cause: 'settings-line-unreadable', stale: false }]);
    expect(records()[0]?.settings).toBe('timed-out');
  });

  it('keeps a read that settles inside the bound', async () => {
    const { feed, records } = rig({ writes: [{ at: 1060, text: ITEM_TEXT }] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'vendor', settings: { threshold: 1.5 } });
  });

  it('reads the persisted set while the start fetch is still pending (INV-6)', async () => {
    const pending: HttpPort = { send: () => new Promise(() => {}) };
    const store = { load: () => Promise.resolve(JSON.stringify({ fetchedAt: '2026-12-06T22:00:00.000Z', artifacts: validBodies() })), save: () => Promise.resolve() };
    const holder = createLocalDataHolder({ http: pending, store, clock: new FakeClock(), build: buildAdvisorIndices, baseUrl: 'https://pages.test/' });
    void holder.start();
    await vi.waitFor(() => {
      expect(holder.current()).toBeDefined();
    });
    const { feed, records } = rig({ ...TEXT, localData: holder });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'vendor', localData: PUBLISHED_AT });
  });

  it("gives the next tap a resaved filter's new threshold, and reads no line while the time is unchanged", async () => {
    const path = 'C:/Users/player/Documents/My Games/Path of Exile 2/crafting-bases.filter';
    const fixture = await readFile(nodePath.join(import.meta.dirname, '..', '..', 'fixtures', 'crafting-bases.filter'), 'utf8');
    const file = new FakeSettingsFile();
    file.write(path, fixture, 100);
    const settings = createSettingsLineReader(file, path);
    const { feed, records } = rig({
      writes: [
        { at: 1010, text: ITEM_TEXT },
        { at: 1020, text: `${ITEM_TEXT}\nsecond` },
        { at: 1030, text: `${ITEM_TEXT}\nthird` },
      ],
      settings,
    });
    await feed(CTRL_DOWN, A_DOWN, A_UP, A_DOWN, A_UP);
    expect(file.firstLineReads).toBe(1);
    const [firstLine = '', ...rest] = fixture.split('\n');
    file.write(path, [firstLine.replace('threshold=1.5', 'threshold=4'), ...rest].join('\n'), 200);
    await feed(A_DOWN);
    expect(file.firstLineReads).toBe(2);
    expect(records().map((record) => record.settings)).toEqual([
      { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 },
      { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 },
      { threshold: 4, recipeId: 'greater', craftingItemLevel: 82 },
    ]);
  });
});

describe('the tap outcome and its AD-42 line (E02-REQ-19, E02-REQ-20)', () => {
  it('shows a *tap error* Badge and writes one line when the assembly throws', async () => {
    const broken = Object.defineProperty({ ...localDataAt() }, 'indices', {
      get() {
        throw new Error('index broken');
      },
    });
    const { feed, records, shows } = rig({ writes: [{ at: 1030, text: ITEM_TEXT }], localData: fixedLocalData(broken) });
    await expect(feed(CTRL_DOWN, A_DOWN)).resolves.toBeUndefined();
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'no-verdict', cause: 'tap-error', stale: false }]);
    expect(records()).toHaveLength(1);
    expect(records()[0]).toMatchObject({ outcome: 'tap-error', localData: PUBLISHED_AT, error: 'index broken' });
  });

  it('caps the kept Item Text and error message', () => {
    const line = formatTapRecord({ at: '2026-12-06T12:00:00.000Z', t0: 1, copySent: 2, clipboardChange: 3, badgeShown: 4, outcome: 'tap-error', appVersion: '0.0.0', itemText: 'x'.repeat(5000), error: 'y'.repeat(600) });
    const record = TapRecordSchema.parse(JSON.parse(line));
    expect(record.itemText).toHaveLength(ITEM_TEXT_MAX);
    expect(record.error).toHaveLength(ERROR_MAX);
  });

  it('records the outcome, app version and Local Data of each tap, and the Item Text only when it did not parse', async () => {
    const entry = hybridEntry();
    const { feed, records, shows } = rig({
      writes: [
        { at: 1010, text: ITEM_TEXT },
        { at: 1020, text: 'what the player copied before' },
        { at: 1030, text: ITEM_TEXT.replace('Rarity: Magic', 'Rarity: Rare') },
      ],
      localData: fixedLocalData(localDataWith({ tracked: [entry], dataset: [priced(entry, 2)] })),
    });
    await feed(CTRL_DOWN, A_DOWN, A_UP, A_DOWN, A_UP, A_DOWN, A_UP, A_DOWN);
    expect(shows().map((call) => call.content)).toEqual([
      { kind: 'verdict', verdict: 'sell', stale: false },
      { kind: 'no-verdict', cause: 'item-text-not-parsed', stale: false },
      { kind: 'no-verdict', cause: 'not-magic', stale: false },
      { kind: 'no-verdict', cause: 'no-item-text', stale: false },
    ]);
    expect(records().map(({ outcome, appVersion, localData, itemText, error }) => ({ outcome, appVersion, localData, itemText, error }))).toEqual([
      { outcome: 'sell', appVersion: '0.0.0', localData: PUBLISHED_AT, itemText: undefined, error: undefined },
      { outcome: 'item-text-not-parsed', appVersion: '0.0.0', localData: PUBLISHED_AT, itemText: 'what the player copied before', error: undefined },
      { outcome: 'not-magic', appVersion: '0.0.0', localData: PUBLISHED_AT, itemText: undefined, error: undefined },
      { outcome: 'no-item-text', appVersion: '0.0.0', localData: PUBLISHED_AT, itemText: undefined, error: undefined },
    ]);
  });

  it('still parses a line written before story 2.5', () => {
    const old = { at: '2026-12-06T12:00:00.000Z', t0: 1, copySent: 2, clipboardChange: 3, badgeShown: 4, outcome: 'empty', copySkipped: JSON_NULL, appVersion: '0.0.0', localData: JSON_NULL };
    expect(TapRecordSchema.parse(old).outcome).toBe('empty');
  });
});

describe('the stale mark on the Badge (E04-REQ-04, INV-17)', () => {
  const entry = hybridEntry();
  const sellPair = (fetchedAt: string) => fixedLocalData({ ...localDataWith({ tracked: [entry], dataset: [priced(entry, 2)] }), fetchedAt });

  it.each([
    ['23 h 59 min', '2026-12-05T12:01:00.000Z', false],
    ['24 h 1 min', '2026-12-05T11:59:00.000Z', true],
  ])('marks a sell pair whose set validated %s before the tap: %s, and keeps the Verdict', async (_label, fetchedAt, isMarked) => {
    const { feed, records, shows } = rig({ writes: [{ at: 1030, text: ITEM_TEXT }], localData: sellPair(fetchedAt) });
    await feed(CTRL_DOWN, A_DOWN);
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'verdict', verdict: 'sell', stale: isMarked }]);
    expect(records()[0]).toMatchObject({ outcome: 'sell', stale: isMarked });
  });

  it('marks no Badge when there is no Local Data: the cause is *no data*', async () => {
    const { feed, records, shows } = rig({ writes: [{ at: 1030, text: ITEM_TEXT }], localData: fixedLocalData(undefined) });
    await feed(CTRL_DOWN, A_DOWN);
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'no-verdict', cause: 'no-local-data', stale: false }]);
    expect(records()[0]?.stale).toBe(false);
  });

  it('decides from the current set while a refresh is in flight (INV-6)', async () => {
    const pending: HttpPort = { send: () => new Promise(() => {}) };
    const store = { load: () => Promise.resolve(JSON.stringify({ fetchedAt: '2026-12-06T11:00:00.000Z', artifacts: validBodies() })), save: () => Promise.resolve() };
    const holder = createLocalDataHolder({ http: pending, store, clock: new FakeClock(), build: buildAdvisorIndices, baseUrl: 'https://pages.test/' });
    void holder.start();
    await vi.waitFor(() => {
      expect(holder.current()).toBeDefined();
    });
    void holder.refresh();
    const { feed, records } = rig({ writes: [{ at: 1030, text: ITEM_TEXT }], localData: holder });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'vendor', localData: PUBLISHED_AT, stale: false });
  });
});
