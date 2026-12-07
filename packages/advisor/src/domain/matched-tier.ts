import type { ModifierWeight, WeightsLine, WeightsPool } from '@poe/contracts';

import type { ResolvedModifier } from './item-resolve.ts';

type ResolvedLine = ResolvedModifier['lines'][number];

export type TierMatch =
  | { readonly kind: 'matched'; readonly tier: ModifierWeight; readonly index: number }
  | { readonly kind: 'no-matching-tier' }
  | { readonly kind: 'several-tiers' };

function isSameRanges(line: ResolvedLine, ranges: WeightsLine['ranges']): boolean {
  return (
    line.values.length === ranges.length &&
    line.values.every(({ range }, index) => range[0] === ranges[index]?.[0] && range[1] === ranges[index]?.[1])
  );
}

function isPair(line: ResolvedLine, tierLine: WeightsLine): boolean {
  const { statId } = tierLine;
  if (statId === null) {
    return false;
  }
  const isSameStat = line.statId === undefined ? line.statIds.includes(statId) : line.statId === statId;
  return isSameStat && isSameRanges(line, tierLine.ranges);
}

/** Whether the item's lines pair one for one with distinct tier lines; the order of either may differ. */
function isOneForOne(lines: readonly ResolvedLine[], tierLines: readonly WeightsLine[]): boolean {
  const [line, ...rest] = lines;
  return line === undefined
    ? tierLines.length === 0
    : tierLines.some((tierLine, index) => isPair(line, tierLine) && isOneForOne(rest, tierLines.toSpliced(index, 1)));
}

/** AD-38's Matched Tier: the one tier of the slot's pool with the modifier's tier number and its stat lines one for one (GM-42). */
export function matchTier(pool: WeightsPool, modifier: ResolvedModifier): TierMatch {
  const label = `T${String(modifier.tier)}`;
  const matches = pool.entries
    .map((tier, index) => ({ tier, index }))
    .filter(({ tier }) => tier.tierLabel === label && isOneForOne(modifier.lines, tier.lines));
  const [only, ...more] = matches;
  if (only === undefined) {
    return { kind: 'no-matching-tier' };
  }
  return more.length > 0 ? { kind: 'several-tiers' } : { kind: 'matched', ...only };
}
