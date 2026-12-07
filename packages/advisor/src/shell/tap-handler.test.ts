import { describe, expect, it, vi } from 'vitest';

import { CLIPBOARD_TIMEOUT_MS } from './clipboard-wait.ts';
import type { ForegroundWindowPort } from './ports/foreground-window.ts';
import { fakeForeground } from './test-support/fake-ports.ts';
import { JSON_NULL } from './test-support/json-null.ts';
import { fixedLocalData, PUBLISHED_AT } from './test-support/local-data-fixtures.ts';
import { A_DOWN, A_UP, CTRL_DOWN, GAME, ITEM_TEXT, rig } from './test-support/tap-rig.ts';
import { JEWEL, jewelEntry, localDataWith, type LocalDataParts, priced, sapphireWithTwinTier } from './test-support/verdict-fixtures.ts';

describe('the tap edge (E02-REQ-04, INV-3)', () => {
  it('counts a held A as one tap, and the next press as the second', async () => {
    const { copyKey, feed, records } = rig();
    await feed(CTRL_DOWN, A_DOWN, A_DOWN, A_UP, A_DOWN);
    expect(copyKey.sends()).toBe(2);
    expect(records()).toHaveLength(2);
  });

  it('ignores A without Ctrl', async () => {
    const { copyKey, feed, log } = rig();
    await feed(A_DOWN, A_UP);
    expect(copyKey.sends()).toBe(0);
    expect(log.lines).toEqual([]);
  });
});

describe('the foreground gate (E02-REQ-05)', () => {
  it.each([
    ['another app is in front', 'Code.exe'],
    ['the lookup finds no image', undefined],
    ['the lookup throws', new Error('GetForegroundWindow failed')],
  ])('sends nothing, shows nothing and logs nothing when %s', async (_label, image) => {
    const { copyKey, display, log, feed } = rig({ foreground: fakeForeground(image) });
    await expect(feed(CTRL_DOWN, A_DOWN)).resolves.toBeUndefined();
    expect(copyKey.sends()).toBe(0);
    expect(display.calls).toEqual([]);
    expect(log.lines).toEqual([]);
  });
});

describe('the clipboard change (E02-REQ-06, E02-REQ-07)', () => {
  it('ends in *no item text* when the number does not change, without reading the text', async () => {
    const { clipboard, feed, records, shows } = rig();
    await feed(CTRL_DOWN, A_DOWN);
    expect(clipboard.reads).toBe(0);
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'no-verdict', cause: 'no-item-text', stale: false }]);
    const [record] = records();
    expect(record).toMatchObject({ outcome: 'no-item-text', clipboardChange: JSON_NULL, copySent: 1000 });
    expect(record?.badgeShown).toBeGreaterThan(1000 + CLIPBOARD_TIMEOUT_MS);
  });

  it('reads the same text once when the number changed', async () => {
    const { clipboard, feed, records, shows } = rig({ startText: ITEM_TEXT, writes: [{ at: 1030, text: ITEM_TEXT }] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(clipboard.reads).toBe(1);
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'verdict', verdict: 'vendor', stale: false }]);
    expect(records()[0]).toMatchObject({ outcome: 'vendor', clipboardChange: 1030 });
  });

  it('reads once per change, and waits past an empty text for the next change', async () => {
    const { clipboard, feed, records } = rig({
      writes: [
        { at: 1020, text: '' },
        { at: 1040, text: ITEM_TEXT },
      ],
    });
    await feed(CTRL_DOWN, A_DOWN);
    expect(clipboard.reads).toBe(2);
    expect(records()[0]).toMatchObject({ outcome: 'vendor', clipboardChange: 1040 });
  });

  it('still times out after an empty text with no later change', async () => {
    const { clipboard, feed, records } = rig({ writes: [{ at: 1020, text: '' }] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(clipboard.reads).toBe(1);
    expect(records()[0]).toMatchObject({ outcome: 'no-item-text', clipboardChange: JSON_NULL });
  });

  it('ignores a change that lands after the timeout', async () => {
    const { clipboard, feed, records } = rig({ writes: [{ at: 1000 + CLIPBOARD_TIMEOUT_MS + 1, text: ITEM_TEXT }] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(clipboard.reads).toBe(0);
    expect(records()[0]?.outcome).toBe('no-item-text');
  });
});

describe('one copy, never retried (INV-1)', () => {
  it('ends a tap whose copy throws in *no item text*, with one log line', async () => {
    const { copyKey, feed, records, shows } = rig({ copyFailure: new Error('copy failed') });
    await feed(CTRL_DOWN, A_DOWN);
    expect(copyKey.sends()).toBe(1);
    expect(shows()).toHaveLength(1);
    expect(records()).toEqual([expect.objectContaining({ outcome: 'no-item-text', copySent: JSON_NULL, clipboardChange: JSON_NULL })]);
  });
});

describe('the tap record (E02-REQ-10, OKR-2)', () => {
  it('writes one AD-42 line with every time of the tap', async () => {
    const { feed, log } = rig({ writes: [{ at: 1042, text: ITEM_TEXT }] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(log.lines).toHaveLength(1);
    expect(JSON.parse(log.lines[0] ?? '')).toEqual({
      at: '2026-12-06T12:00:00.000Z',
      t0: 1000,
      copySent: 1000,
      clipboardChange: 1042,
      badgeShown: 1042,
      outcome: 'vendor',
      copySkipped: JSON_NULL,
      appVersion: '0.0.0',
      localData: PUBLISHED_AT,
      stale: false,
      settings: { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 },
    });
  });

  it('keeps the Item Text of a tap that ends in a tier cause, and of no Verdict (E03-REQ-06, AD-42)', async () => {
    const entry = jewelEntry();
    const offRange = JEWEL.replace('Recover 1(1-2)%', 'Recover 1(1-3)%');
    const records = async (text: string, parts: LocalDataParts) => {
      const tap = rig({ writes: [{ at: 1010, text }], localData: fixedLocalData(localDataWith({ tracked: [entry], dataset: [priced(entry, 2)], ...parts })) });
      await tap.feed(CTRL_DOWN, A_DOWN);
      return tap.records().map(({ outcome, itemText }) => ({ outcome, itemText }));
    };
    expect(await records(offRange, {})).toEqual([{ outcome: 'no-matching-tier', itemText: offRange }]);
    expect(await records(JEWEL, { bases: { jewel: { Sapphire: sapphireWithTwinTier() } } })).toEqual([{ outcome: 'several-tiers', itemText: JEWEL }]);
    expect(await records(JEWEL, {})).toEqual([{ outcome: 'augment', itemText: undefined }]);
    expect(await records(JEWEL, { withoutWeights: true })).toEqual([{ outcome: 'no-weights-file', itemText: undefined }]);
  });

  it('still shows the Badge when the store fails', async () => {
    const { feed, shows } = rig({ logFailure: new Error('disk full') });
    await expect(feed(CTRL_DOWN, A_DOWN)).resolves.toBeUndefined();
    expect(shows()).toHaveLength(1);
  });
});

describe('the copy and its clipboard change', () => {
  it('reads the sequence number before the copy, so a change the copy makes at once counts', async () => {
    const { feed, records } = rig({ copiedText: ITEM_TEXT });
    await feed(CTRL_DOWN, A_DOWN);
    expect(records()[0]).toMatchObject({ outcome: 'vendor', copySent: 1000, clipboardChange: 1001 });
  });

  it('runs a tap that arrives during an earlier tap after it, and credits each change to its own tap', async () => {
    const { copyKey, clipboard, feed, records, handle } = rig({
      writes: [
        { at: 1030, text: ITEM_TEXT },
        { at: 1060, text: `${ITEM_TEXT}\nsecond` },
      ],
    });
    await feed(CTRL_DOWN);
    const first = handle(A_DOWN);
    void handle(A_UP);
    const second = handle(A_DOWN);
    await Promise.all([first, second]);
    expect(copyKey.sends()).toBe(2);
    expect(clipboard.reads).toBe(2);
    expect(records().map((record) => [record.t0, record.clipboardChange, record.outcome])).toEqual([
      [1000, 1030, 'vendor'],
      [1000, 1060, 'vendor'],
    ]);
  });

  it("sends tap 2's copy without waiting for tap 1's paint or log line", async () => {
    const { copyKey, clipboard, display, handle, feed } = rig({
      writes: [
        { at: 1030, text: ITEM_TEXT },
        { at: 1060, text: `${ITEM_TEXT}
second` },
      ],
    });
    display.paints = false;
    await feed(CTRL_DOWN);
    void handle(A_DOWN);
    void handle(A_UP);
    void handle(A_DOWN);
    await vi.waitFor(() => {
      expect(clipboard.reads).toBe(2);
    });
    expect(copyKey.sends()).toBe(2);
  });
});

/** The game in front at the key-down, then `later` for every lookup after it. */
function foregroundThen(later: string): ForegroundWindowPort {
  let lookups = 0;
  return {
    imageName() {
      lookups += 1;
      return lookups === 1 ? GAME : later;
    },
  };
}

describe('the send-time check (AD-34, INV-1, INV-2)', () => {
  it('sends nothing when the game left the front before the send, and logs why', async () => {
    const { copyKey, clipboard, feed, records, shows } = rig({ foreground: foregroundThen('Code.exe') });
    await feed(CTRL_DOWN, A_DOWN);
    expect(copyKey.sends()).toBe(0);
    expect(clipboard.reads).toBe(0);
    expect(shows().map((call) => call.content)).toEqual([{ kind: 'no-verdict', cause: 'no-item-text', stale: false }]);
    expect(records()).toEqual([
      expect.objectContaining({ outcome: 'no-item-text', copySent: JSON_NULL, copySkipped: 'game-not-in-front' }),
    ]);
  });

  it('sends nothing when the player released Ctrl before the send, and logs why', async () => {
    const { copyKey, feed, records } = rig({ ctrlDown: [false] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(copyKey.sends()).toBe(0);
    expect(records()).toEqual([
      expect.objectContaining({ outcome: 'no-item-text', copySent: JSON_NULL, copySkipped: 'ctrl-released' }),
    ]);
  });

  it('sends no stray copy when the hook missed a Ctrl key-up, as after Win+L', async () => {
    const { copyKey, feed, records } = rig({ ctrlDown: [true, false] });
    await feed(CTRL_DOWN, A_DOWN, A_UP, A_DOWN);
    expect(copyKey.sends()).toBe(1);
    expect(records().map((record) => record.copySkipped)).toEqual([JSON_NULL, 'ctrl-released']);
  });

  it('treats a failed Ctrl lookup as released', async () => {
    const { copyKey, feed, records } = rig({ ctrlDown: [new Error('GetAsyncKeyState failed')] });
    await feed(CTRL_DOWN, A_DOWN);
    expect(copyKey.sends()).toBe(0);
    expect(records()[0]?.copySkipped).toBe('ctrl-released');
  });
});
