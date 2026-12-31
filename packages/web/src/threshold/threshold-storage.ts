// The Payout Threshold's bounds and its persisted value (FR-7, AD-15, UX-DR37), under its own
// storage key. Each access is guarded: a failing storage gives the default.

import { MONEY_DECIMALS } from '../shared/money';
import { DEFAULT_THRESHOLD } from '../shared/product';

export const THRESHOLD_MIN = 0;
export const THRESHOLD_MAX = 3;
export const THRESHOLD_STEP = 0.05;
export const THRESHOLD_DECIMALS = MONEY_DECIMALS;

export const THRESHOLD_STORAGE_KEY = 'poe-cbpc.payoutThreshold';

/** Where one page mode keeps its threshold, and the upper end of its range. */
export interface ThresholdSlot {
  readonly key: string;
  readonly max: number;
}

const CRAFTING_BASES_SLOT: ThresholdSlot = { key: THRESHOLD_STORAGE_KEY, max: THRESHOLD_MAX };

/** Plain decimal notation only: no sign, exponent, hex or padding. */
const STORED_FORM = /^\d+(\.\d+)?$/;

function roundToDecimals(value: number): number {
  const factor = 10 ** THRESHOLD_DECIMALS;
  return Math.round(value * factor) / factor;
}

/** A finite value into [0, max], at 2dp. A parse above `max` ranks at `max`. */
export function clampThreshold(value: number, max = THRESHOLD_MAX): number {
  return roundToDecimals(Math.min(max, Math.max(THRESHOLD_MIN, value)));
}

function defaultStorage(): Storage {
  return globalThis.localStorage;
}

/** Read once at mount; anything but a finite number in [0, max] gives `DEFAULT_THRESHOLD`. */
export function readStoredThreshold(storage?: Pick<Storage, 'getItem'>, { key, max }: ThresholdSlot = CRAFTING_BASES_SLOT): number {
  try {
    const raw = (storage ?? defaultStorage()).getItem(key);
    if (raw === null || !STORED_FORM.test(raw)) {
      return DEFAULT_THRESHOLD;
    }
    const value = Number(raw);
    return !Number.isFinite(value) || value < THRESHOLD_MIN || value > max ? DEFAULT_THRESHOLD : roundToDecimals(value);
  } catch {
    return DEFAULT_THRESHOLD;
  }
}

/** Persists the ranking threshold. A storage that throws is ignored. */
export function writeStoredThreshold(value: number, storage?: Pick<Storage, 'setItem'>, { key, max }: ThresholdSlot = CRAFTING_BASES_SLOT): void {
  try {
    (storage ?? defaultStorage()).setItem(key, String(clampThreshold(value, max)));
  } catch {
    // Browser storage is a convenience: a blocked write leaves the page as it is.
  }
}
