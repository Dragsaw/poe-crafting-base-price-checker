import type { Slot } from '../../probability.ts';

/** Counts kinds of jewel (two prefixes, two suffixes) from one bit mask for each modifier. */

/** Bit `g` of a modifier's mask is set when group `g` matches the modifier's line. */
export type GroupMasks = readonly number[];

/** Turns the count of each mask into the count of its subsets. */
function addSubsets(counts: Float64Array, groupCount: number): void {
  for (let bit = 1; bit < 1 << groupCount; bit <<= 1) {
    // `(mask + 1) | bit` goes to the next mask that holds the bit.
    for (let mask = bit; mask < counts.length; mask = (mask + 1) | bit) {
      counts[mask] = (counts[mask] ?? 0) + (counts[mask ^ bit] ?? 0);
    }
  }
}

const pairCount = (count: number): number => (count * (count - 1)) / 2;

/** -1 for a mask with an odd number of bits, and 1 for the others. */
function signOf(mask: number): number {
  let sign = 1;
  for (let rest = mask; rest !== 0; rest &= rest - 1) {
    sign = -sign;
  }
  return sign;
}

/**
 * The kinds that each group matches, from the modifiers that `without` does not mark. It ignores excluded pairs,
 * so it is never below the true count. Inclusion and exclusion over the sets of groups replaces a walk over all kinds.
 */
export function kindsInAllGroups(masks: GroupMasks, slots: readonly Slot[], groupCount: number, without: readonly boolean[] = []): number {
  const size = 1 << groupCount;
  const prefixes = new Float64Array(size);
  const suffixes = new Float64Array(size);
  for (const [modifier, mask] of masks.entries()) {
    if (without[modifier] === true) {
      continue;
    }
    const counts = slots[modifier] === 'suffix' ? suffixes : prefixes;
    counts[mask] = (counts[mask] ?? 0) + 1;
  }
  addSubsets(prefixes, groupCount);
  addSubsets(suffixes, groupCount);
  let kinds = 0;
  for (let mask = 0; mask < size; mask++) {
    const term = pairCount(prefixes[mask] ?? 0) * pairCount(suffixes[mask] ?? 0);
    kinds += term === 0 ? 0 : term * signOf(mask ^ (size - 1));
  }
  return kinds;
}

/** How many of the listed kinds or triples each group matches. */
export function countInAllGroups(masks: GroupMasks, sets: readonly (readonly number[])[], groupCount: number): number {
  let count = 0;
  for (const set of sets) {
    if (isInAllGroups(masks, set, groupCount)) {
      count++;
    }
  }
  return count;
}

export function isInAllGroups(masks: GroupMasks, modifiers: readonly number[], groupCount: number): boolean {
  let found = 0;
  for (const modifier of modifiers) {
    found |= masks[modifier] ?? 0;
  }
  return found === (1 << groupCount) - 1;
}
