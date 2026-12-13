import type { CraftedTrackedEntry, ModifierReference, TrackedFile, WeightsFile, WeightsPool } from '@poe/contracts';
import { lineSet, poolOf, statIds } from '@poe/core';

import type { Slot } from './lookup-weights.ts';

/** Why one reference of a tracked entry has no counterpart in the weights file or the trade catalogue. */
export type OrphanReason =
  | 'class-absent'
  | 'stat-absent-in-slot'
  | 'stat-in-other-slot'
  | 'hybrid-family-absent'
  | 'stat-absent-on-trade'
  | 'base-absent-on-trade';

export interface Orphan {
  readonly index: number;
  readonly className: string;
  readonly reason: OrphanReason;
  readonly slot?: Slot;
  readonly statId?: string;
  readonly baseTypeId?: string;
}

export interface OrphanReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly skippedPruned: number;
  readonly orphans: readonly Orphan[];
}

/** What the trade catalogue offers: every stat id it lists (all groups, prefixed) and non-unique base types. */
export interface TradeIds {
  readonly statIds: ReadonlySet<string>;
  readonly baseTypeIds: ReadonlySet<string>;
}

function isSameList(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((each, index) => each === right[index]);
}

function hasStat(pool: WeightsPool, statId: string): boolean {
  return pool.entries.some((tier) => tier.lines.some((line) => line.statId === statId));
}

function referenceOrphans(
  reference: ModifierReference,
  slot: Slot,
  pools: Readonly<Record<Slot, WeightsPool>>,
  trade: TradeIds,
): Omit<Orphan, 'index' | 'className'>[] {
  const other: Slot = slot === 'prefix' ? 'suffix' : 'prefix';
  const found: Omit<Orphan, 'index' | 'className'>[] = [];
  const ids = statIds(reference);
  for (const statId of ids) {
    if (!trade.statIds.has(statId)) {
      found.push({ reason: 'stat-absent-on-trade', slot, statId });
    }
    if (!hasStat(pools[slot], statId)) {
      found.push({ reason: hasStat(pools[other], statId) ? 'stat-in-other-slot' : 'stat-absent-in-slot', slot, statId });
    }
  }
  if (reference.kind === 'hybrid' && found.length === 0 && pools[slot].entries.every((tier) => !isSameList(lineSet(tier), ids))) {
    found.push({ reason: 'hybrid-family-absent', slot, statId: ids.join('+') });
  }
  return found;
}

function craftedOrphans(entry: CraftedTrackedEntry, index: number, weights: WeightsFile, trade: TradeIds): Orphan[] {
  const lookup = poolOf(weights, entry.categoryId, entry.className);
  return lookup.ok ? (['prefix', 'suffix'] as const).flatMap((slot) =>
    referenceOrphans(entry[slot], slot, lookup.pools, trade).map((each) => ({ index, className: entry.className, ...each })),
  ) : [{ index, className: entry.className, reason: 'class-absent' }];
}

/** Every non-pruned entry whose class, stat, slot or base no longer exists (a pruned tombstone never syncs, AD-12). */
export function findOrphans(tracked: TrackedFile, weights: WeightsFile, trade: TradeIds): OrphanReport {
  const orphans: Orphan[] = [];
  let skippedPruned = 0;
  for (const [index, entry] of tracked.entries.entries()) {
    if (entry.status === 'pruned') {
      skippedPruned += 1;
      continue;
    }
    if (entry.kind === 'crafted') {
      orphans.push(...craftedOrphans(entry, index, weights, trade));
    } else if (!trade.baseTypeIds.has(entry.baseTypeId)) {
      orphans.push({ index, className: entry.className, reason: 'base-absent-on-trade', baseTypeId: entry.baseTypeId });
    }
  }
  return { ok: orphans.length === 0, checked: tracked.entries.length - skippedPruned, skippedPruned, orphans };
}
