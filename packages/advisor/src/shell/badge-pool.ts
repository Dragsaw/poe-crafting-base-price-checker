import type { BadgeContent } from '../domain/badge-content.ts';
import type { BadgeDisplayPort } from './ports/badge-display.ts';
import type { Cancel, ClockPort } from './ports/clock.ts';

/** AD-35's pool size [ASSUMPTION: A-2]. */
export const BADGE_POOL_SIZE = 12;
/** INV-9. */
export const BADGE_LIFETIME_MS = 5000;
/** A paint report later than this is logged as `badgeShown: null`. */
export const PAINT_REPORT_TIMEOUT_MS = 1000;

interface Slot {
  visible: boolean;
  /** Show order; the lowest visible one is the oldest Badge. */
  shownSequence: number;
  cancelHide: Cancel | undefined;
}

export interface BadgePool {
  /** Shows one Badge; resolves with its paint time, or `undefined` when none was reported. */
  show(content: BadgeContent): Promise<number | undefined>;
}

function pickSlot(slots: readonly Slot[]): number {
  const free = slots.findIndex((slot) => !slot.visible);
  if (free !== -1) {
    return free;
  }
  let oldest = 0;
  for (const [index, slot] of slots.entries()) {
    if (slot.shownSequence < (slots[oldest]?.shownSequence ?? Infinity)) {
      oldest = index;
    }
  }
  return oldest;
}

async function paintTime(clock: ClockPort, painted: Promise<number | undefined>): Promise<number | undefined> {
  let cancelTimeout: Cancel | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    cancelTimeout = clock.schedule(PAINT_REPORT_TIMEOUT_MS, () => {
      resolve(undefined);
    });
  });
  try {
    return await Promise.race([painted, timeout]);
  } catch {
    return undefined;
  } finally {
    cancelTimeout?.();
  }
}

/** A Badge stays 5 s, a new one never hides an earlier one, and a full pool reuses the oldest (AD-35). */
export function createBadgePool(display: BadgeDisplayPort, clock: ClockPort): BadgePool {
  const slots: Slot[] = Array.from({ length: display.size }, () => ({
    visible: false,
    shownSequence: 0,
    cancelHide: undefined,
  }));
  let sequence = 0;
  return {
    show(content) {
      const index = pickSlot(slots);
      const slot = slots[index];
      if (slot === undefined) {
        return Promise.resolve(undefined);
      }
      slot.cancelHide?.();
      sequence += 1;
      slot.visible = true;
      slot.shownSequence = sequence;
      slot.cancelHide = clock.schedule(BADGE_LIFETIME_MS, () => {
        slot.visible = false;
        slot.cancelHide = undefined;
        display.hide(index);
      });
      return paintTime(
        clock,
        Promise.try(() => display.show(index, content)),
      );
    },
  };
}
