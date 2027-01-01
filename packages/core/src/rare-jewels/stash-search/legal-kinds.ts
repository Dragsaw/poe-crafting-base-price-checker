import type { JewelPool } from '../jewel-pool.ts';

/** The jewels that can exist, as indexes into `pool.modifiers` (GM-15, GM-16, GM-67). */
export interface LegalKinds {
  /** Whether a jewel can hold the modifiers together: no excluded pair, and at most two in each slot. */
  readonly canHold: (modifiers: readonly number[]) => boolean;
  readonly forEach: (visit: (p1: number, p2: number, s1: number, s2: number) => void) => void;
  /** Each kind that holds at least one of the triples, once. */
  readonly holding: (triples: readonly (readonly number[])[]) => readonly (readonly number[])[];
}

type Pair = readonly [number, number];

export function legalKinds({ modifiers, excludedPairs }: JewelPool): LegalKinds {
  const indexOf = new Map(modifiers.map(({ statId }, index) => [statId, index]));
  const size = modifiers.length;
  const excluded = new Set(
    excludedPairs.flatMap(([a, b]) => {
      const [left, right] = [indexOf.get(a) ?? -1, indexOf.get(b) ?? -1];
      return [left * size + right, right * size + left];
    }),
  );
  const isPair = (left: number, right: number): boolean => left !== right && !excluded.has(left * size + right);
  const pairsOf = (slot: string): Pair[] => {
    const ofSlot = modifiers
      .keys()
      .filter((index) => modifiers[index]?.slot === slot)
      .toArray();
    return ofSlot.flatMap((left, at) =>
      ofSlot
        .slice(at + 1)
        .filter((right) => isPair(left, right))
        .map((right): Pair => [left, right]),
    );
  };
  const prefixPairs = pairsOf('prefix');
  const suffixPairs = pairsOf('suffix');
  const isCrossExcluded = excludedPairs.some(([a, b]) => modifiers[indexOf.get(a) ?? -1]?.slot !== modifiers[indexOf.get(b) ?? -1]?.slot);

  const canHold = (held: readonly number[]): boolean =>
    held.every((index) => index >= 0) &&
    held.every((left, at) => held.slice(at + 1).every((right) => isPair(left, right))) &&
    (['prefix', 'suffix'] as const).every((slot) => held.filter((index) => modifiers[index]?.slot === slot).length <= 2);

  return {
    canHold,
    forEach: (visit) => {
      for (const [p1, p2] of prefixPairs) {
        for (const [s1, s2] of suffixPairs) {
          if (!isCrossExcluded || (isPair(p1, s1) && isPair(p1, s2) && isPair(p2, s1) && isPair(p2, s2))) {
            visit(p1, p2, s1, s2);
          }
        }
      }
    },
    holding: (triples) => {
      const kinds = new Map<string, readonly number[]>();
      for (const triple of triples) {
        for (let fourth = 0; fourth < size; fourth++) {
          const kind = [...triple, fourth];
          if (!canHold(kind)) {
            continue;
          }
          const sorted = kind.toSorted((a, b) => a - b);
          kinds.set(sorted.join(','), sorted);
        }
      }
      return kinds.values().toArray();
    },
  };
}
