import { describe, expect, it } from 'vitest';

import { BADGE_LIFETIME_MS, BADGE_POOL_SIZE, createBadgePool, PAINT_REPORT_TIMEOUT_MS } from './badge-pool.ts';
import { FakeBadgeDisplay } from './test-support/fake-badge-display.ts';
import { FakeClock } from './test-support/fake-clock.ts';

const VENDOR = { kind: 'verdict', verdict: 'vendor', stale: false } as const;

function rig() {
  const clock = new FakeClock(0);
  const display = new FakeBadgeDisplay(clock, BADGE_POOL_SIZE);
  return { clock, display, pool: createBadgePool(display, clock) };
}

describe('the Badge pool (E02-REQ-09, INV-9, INV-10)', () => {
  it('hides a Badge at 5 s, not before', async () => {
    const { clock, display, pool } = rig();
    await pool.show(VENDOR);
    clock.advance(BADGE_LIFETIME_MS - 1);
    expect(display.visible).toEqual(new Set([0]));
    clock.advance(1);
    expect(display.visible).toEqual(new Set());
    expect(display.calls.at(-1)).toEqual({ action: 'hide', slot: 0, at: BADGE_LIFETIME_MS });
  });

  it('reuses the oldest window for the 13th tap inside 5 s and hides no other one early', async () => {
    const { clock, display, pool } = rig();
    for (let tap = 0; tap < 13; tap++) {
      // eslint-disable-next-line no-await-in-loop -- sequential on purpose: one tap after another
      await pool.show(VENDOR);
      clock.advance(100);
    }
    const shows = display.calls.filter((call) => call.action === 'show');
    expect(shows.map((call) => call.slot)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]);
    expect(display.visible.size).toBe(BADGE_POOL_SIZE);

    clock.advance(10_000);
    const lastShowOf = new Map(shows.map((call) => [call.slot, call.at]));
    const hides = display.calls.filter((call) => call.action === 'hide');
    expect(hides).toHaveLength(BADGE_POOL_SIZE);
    for (const hide of hides) {
      expect(hide.at).toBe((lastShowOf.get(hide.slot) ?? NaN) + BADGE_LIFETIME_MS);
    }
  });

  it('takes a free window before reusing a visible one', async () => {
    const { clock, display, pool } = rig();
    await pool.show(VENDOR);
    clock.advance(BADGE_LIFETIME_MS);
    await pool.show(VENDOR);
    await pool.show(VENDOR);
    expect(display.calls.filter((call) => call.action === 'show').map((call) => call.slot)).toEqual([0, 0, 1]);
  });

  it('resolves with the paint time, or undefined when no paint is reported in time', async () => {
    const { clock, display, pool } = rig();
    clock.advance(7);
    await expect(pool.show(VENDOR)).resolves.toBe(7);
    display.paints = false;
    const unpainted = pool.show(VENDOR);
    clock.advance(PAINT_REPORT_TIMEOUT_MS);
    await expect(unpainted).resolves.toBeUndefined();
  });

  it('resolves undefined when the display throws', async () => {
    const { clock } = rig();
    const throwing = new FakeBadgeDisplay(clock, 1);
    throwing.show = () => {
      throw new Error('window destroyed');
    };
    await expect(createBadgePool(throwing, clock).show(VENDOR)).resolves.toBeUndefined();
  });
});
