import { readFile } from 'node:fs/promises';
import nodePath from 'node:path';

import type { HttpPort } from '@poe/contracts';
import { describe, expect, it, vi } from 'vitest';

import type { SettingsLineState } from '../domain/settings-line-state.ts';
import { createLocalDataHolder } from './local-data/local-data-holder.ts';
import { createSettingsLineReader } from './settings-line/settings-line-reader.ts';
import type { TapPorts } from './tap-handler.ts';
import { FakeClock } from './test-support/fake-clock.ts';
import { FakeSettingsFile } from './test-support/fake-settings-file.ts';
import { JSON_NULL } from './test-support/json-null.ts';
import { fixedLocalData, fixedSettings, localDataAt, PRESENT_SETTINGS, PUBLISHED_AT, validBodies } from './test-support/local-data-fixtures.ts';
import { A_DOWN, A_UP, CTRL_DOWN, ITEM_TEXT, rig } from './test-support/tap-rig.ts';

describe("the tap's inputs: Local Data and the Settings Line (E02-REQ-16, E02-REQ-17)", () => {
  const TEXT = { writes: [{ at: 1030, text: ITEM_TEXT }] } as const;

  it.each([
    { label: 'no Local Data', localData: fixedLocalData(undefined), settings: PRESENT_SETTINGS, outcome: 'no-local-data' },
    { label: 'no Local Data and no Settings Line', localData: fixedLocalData(undefined), settings: { kind: 'absent' }, outcome: 'no-local-data' },
    { label: 'no Settings Line', localData: fixedLocalData(localDataAt()), settings: { kind: 'absent' }, outcome: 'no-settings-line' },
    { label: 'an unreadable Settings Line', localData: fixedLocalData(localDataAt()), settings: { kind: 'unreadable' }, outcome: 'settings-line-unreadable' },
    { label: 'both present', localData: fixedLocalData(localDataAt()), settings: PRESENT_SETTINGS, outcome: 'empty' },
  ] satisfies { label: string; localData: TapPorts['localData']; settings: SettingsLineState; outcome: string }[])('ends a tap with text and $label in $outcome', async ({ localData, settings, outcome }) => {
    const { feed, records, shows } = rig({ ...TEXT, localData, settings: fixedSettings(settings) });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]?.outcome).toBe(outcome);
    expect(shows().map((call) => call.content)).toEqual([outcome === 'empty' ? { kind: 'empty' } : { kind: 'no-verdict', cause: outcome }]);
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
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'no-verdict', cause: 'settings-line-unreadable' }]);
    expect(records()[0]?.settings).toBe('timed-out');
  });

  it('keeps a read that settles inside the bound', async () => {
    const { feed, records } = rig({ writes: [{ at: 1060, text: ITEM_TEXT }] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'empty', settings: { threshold: 1.5 } });
  });

  it('reads the persisted set while the start fetch is still pending (INV-6)', async () => {
    const pending: HttpPort = { send: () => new Promise(() => {}) };
    const store = { load: () => Promise.resolve(JSON.stringify({ fetchedAt: '2026-12-06T22:00:00.000Z', artifacts: validBodies() })), save: () => Promise.resolve() };
    const holder = createLocalDataHolder({ http: pending, store, clock: new FakeClock(), build: () => ({}), baseUrl: 'https://pages.test/' });
    void holder.start();
    await vi.waitFor(() => {
      expect(holder.current()).toBeDefined();
    });
    const { feed, records } = rig({ ...TEXT, localData: holder });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'empty', localData: PUBLISHED_AT });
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
