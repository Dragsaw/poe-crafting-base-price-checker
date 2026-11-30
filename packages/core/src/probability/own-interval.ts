import { compareByCodeUnit } from '@poe/contracts';
import type { ModifierWeight, WeightsLine, WeightsPool } from '@poe/contracts';

import { lineDigits, nextOnGrid } from './value-grid.ts';

/** The one filter-comparable interval of a banded line. */
export interface Interval {
  readonly min: number;
  readonly max: number;
}

/**
 * A line's derived interval: two pairs give each edge's midpoint, pending OQ-12.
 */
export function interval(line: WeightsLine): Interval {
  const [first, second] = line.ranges;
  if (first === undefined) {
    return { min: 1, max: 1 };
  }
  return second === undefined ? { min: first[0], max: first[1] } : { min: (first[0] + second[0]) / 2, max: (first[1] + second[1]) / 2 };
}

// Keyed by tier identity: `ownInterval` compares each tier's line set once per pool.
const lineSetKeys = new WeakMap<ModifierWeight, string>();

function lineSetKey(entry: ModifierWeight): string {
  let key = lineSetKeys.get(entry);
  if (key === undefined) {
    key = JSON.stringify(lineSet(entry));
    lineSetKeys.set(entry, key);
  }
  return key;
}

// Per pool: its tiers that can roll grouped by line set, and each line's own interval once derived.
const ownIntervals = new WeakMap<WeightsPool, { readonly bySet: Map<string, ModifierWeight[]>; readonly own: Map<WeightsLine, Interval> }>();

/** A tier's own interval on one line, over the unscoped slot pool's tiers whose weight is above 0 (AD-11). */
export function ownInterval(line: WeightsLine, tier: ModifierWeight, pool: WeightsPool): Interval {
  let memo = ownIntervals.get(pool);
  if (memo === undefined) {
    const rolling = pool.entries.filter((entry) => entry.weight > 0);
    memo = { bySet: Map.groupBy(rolling, (entry) => lineSetKey(entry)), own: new Map() };
    ownIntervals.set(pool, memo);
  }
  let own = memo.own.get(line);
  if (own === undefined) {
    own = deriveOwnInterval(line, tier, memo.bySet.get(lineSetKey(tier)) ?? []);
    memo.own.set(line, own);
  }
  return own;
}

function deriveOwnInterval(line: WeightsLine, tier: ModifierWeight, entries: readonly ModifierWeight[]): Interval {
  const derived = interval(line);
  if (line.statId === null || line.ranges.length === 0) {
    return derived;
  }
  let digits = lineDigits(line);
  let highest = -Infinity;
  for (const other of entries) {
    const theirs = sameLine(line, tier, other);
    if (theirs === undefined) {
      continue;
    }
    digits = Math.max(digits, lineDigits(theirs));
    const span = interval(theirs);
    if (span.min <= derived.min && derived.min <= span.max) {
      highest = Math.max(highest, span.max);
    }
  }
  if (highest === -Infinity) {
    return derived;
  }
  const min = nextOnGrid(highest, digits, line.ranges.length);
  return min > derived.max ? derived : { min, max: derived.max };
}

/** The banded line on `line`'s `statId` of `other`, a tier of the same line set, or `undefined` for the tier itself. */
function sameLine(line: WeightsLine, tier: ModifierWeight, other: ModifierWeight): WeightsLine | undefined {
  if (other === tier) {
    return undefined;
  }
  const theirs = other.lines.find((candidate) => candidate.statId === line.statId);
  return theirs === undefined || theirs.ranges.length === 0 ? undefined : theirs;
}

/** `lineSet(entry)`: the non-null `statId`s by code unit; `untrackable` decides `null`. */
export function lineSet(entry: ModifierWeight): readonly string[] {
  return entry.lines.flatMap((line) => line.statId ?? []).toSorted(compareByCodeUnit);
}
