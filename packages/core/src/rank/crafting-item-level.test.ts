import { canonicalKey, compareCanonicalKeys } from '@poe/contracts';
import type { CraftedRankedRow, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import type { CraftingItemLevel } from '../crafting-item-level.ts';
import { combinationProbability, recipeReach } from '../probability.ts';
import {
  chase,
  craftedRows,
  FILLER,
  GREATER,
  poolsFile,
  priced,
  published,
  raw,
  ranked,
  rankCrafted,
  SUFFIX_STAT,
  TARGET,
  tierOf,
} from './test-support.ts';
import type { Pools } from './test-support.ts';

const HIGH = 'explicit.stat_high';
/** A prefix tier at 80 that only an `L` of 82 admits, so the pools at 79 and 82 differ. */
const POOLS: Pools = [
  [tierOf(TARGET, 10), tierOf(FILLER, 10), tierOf(HIGH, 20, 80)],
  [tierOf(SUFFIX_STAT, 10)],
];
const WEIGHTS = poolsFile(['weapon.bow', 'Bows', POOLS]);
const classPools = WEIGHTS.bases['weapon.bow']?.Bows;

const atFloor = (entry: TrackedEntry, itemLevelMin: number): TrackedEntry => ({ ...entry, itemLevelMin });

function rowAt(
  craftingItemLevel: CraftingItemLevel,
  tracked: readonly TrackedEntry[],
  dataset = tracked.map((entry) => published(entry, priced(30))),
  weights = WEIGHTS,
): { readonly ranked?: CraftedRankedRow; readonly unpriced?: CraftedRankedRow } {
  const result = rankCrafted({ tracked, dataset, weights, recipes: [GREATER], craftingItemLevel });
  expect(result.unrankable).toEqual([]);
  return { ranked: craftedRows(result.ordering)[0], unpriced: result.unpricedCrafted[0] };
}

const combinationOf = (row: CraftedRankedRow | undefined, entry: TrackedEntry) =>
  row?.combinations.find((combination) => combination.entryKey === canonicalKey(entry));

const greaterAt = (itemLevel: number) => ({ itemLevel, modifierLevelMin: GREATER.modifierLevelMin });

function probabilityAt(entry: TrackedEntry, itemLevel: number): number {
  if (classPools === undefined || entry.kind !== 'crafted') {
    throw new Error('the fixture is a crafted Bows entry');
  }
  const result = combinationProbability(classPools, entry, greaterAt(itemLevel));
  if (!result.ok) {
    throw new Error(`no probability: ${result.reason.kind}`);
  }
  return result.p;
}

describe('rank: the Crafting Item Level scopes the crafted branch (FR-38, FR-1; AD-17)', () => {
  const low = atFloor(chase('Bows'), 75);
  const top = chase('Bows', FILLER);

  // I/O matrix: "Entry above `L`".
  it('counts only the entries at or below `L`; one above it is not a summand and not a combination', () => {
    const { ranked: row } = rowAt(79, [low, top]);
    expect(row?.summands.map((summand) => summand.entryKey)).toEqual([canonicalKey(low)]);
    expect(row?.summands[0]?.probability).toBe(probabilityAt(low, 79));
    expect(row?.combinations).toEqual([]);
    expect(row?.itemLevelMin).toBe(75);
    expect(rowAt(82, [low, top]).ranked?.summands).toHaveLength(2);
  });

  it('keeps the price of an entry above `L` out of the trust sums', () => {
    const dataset = [published(top, priced(30))];
    expect(rowAt(79, [low, top], dataset).unpriced?.trust).toEqual({ verdict: 'pending', reasons: [{ kind: 'no-prices' }] });
    expect(rowAt(82, [low, top], dataset).ranked?.trust.verdict).toBe('current');
  });

  // I/O matrix: "Nothing counts".
  it('leaves a class with no entry at or below `L` out of every group', () => {
    const tracked = [top, chase('Bows')];
    const result = rankCrafted({ tracked, dataset: tracked.map((entry) => published(entry, priced(30))), weights: WEIGHTS, recipes: [GREATER], craftingItemLevel: 79 });
    expect(result.ordering).toEqual([]);
    expect(result.unpricedCrafted).toEqual([]);
    expect(result.unrankable).toEqual([]);
    expect(rowAt(82, tracked).ranked?.summands).toHaveLength(2);
  });

  it('leaves an Unrankable class with no entry at or below `L` out of the Unrankable group', () => {
    const result = rankCrafted({ tracked: [top], dataset: [], weights: poolsFile(), recipes: [GREATER], craftingItemLevel: 79 });
    expect(result.unrankable).toEqual([]);
    expect(rankCrafted({ tracked: [top], dataset: [], weights: poolsFile(), recipes: [GREATER], craftingItemLevel: 82 }).unrankable).toHaveLength(1);
  });

  // I/O matrix: "Entry above `L` that would exhaust the augment".
  it('skips an entry above `L` before its probability, so its exhausted augment cannot fail the pair', () => {
    const BLOCK = 'explicit.stat_block';
    const exhausting: Pools = [
      [tierOf(TARGET, 10), tierOf(BLOCK, 10, 1, 'shared')],
      [tierOf(SUFFIX_STAT, 10, 1, 'shared'), tierOf(SUFFIX_STAT, 10, 80, 'other')],
    ];
    const blocked = chase('Bows', BLOCK);
    const weights = poolsFile(['weapon.bow', 'Bows', exhausting]);
    const bowPools = weights.bases['weapon.bow']?.Bows;
    if (bowPools === undefined || blocked.kind !== 'crafted') {
      throw new Error('the fixture is a crafted Bows entry');
    }
    expect(combinationProbability(bowPools, blocked, greaterAt(79))).toMatchObject({ ok: false, reason: { kind: 'augment-exhausted' } });
    const { ranked: row } = rowAt(79, [low, blocked], undefined, weights);
    expect(row?.summands.map((summand) => summand.entryKey)).toEqual([canonicalKey(low)]);
  });

  // I/O matrix: "One pool per pair".
  it('scopes every counted entry to `L`, not to its own floor', () => {
    const mid = atFloor(chase('Bows', FILLER), 79);
    const { ranked: row } = rowAt(82, [low, mid]);
    expect(row?.summands.map((summand) => summand.probability)).toEqual([probabilityAt(low, 82), probabilityAt(mid, 82)]);
    expect(probabilityAt(low, 82)).not.toBe(probabilityAt(low, 75));
    expect(probabilityAt(mid, 82)).not.toBe(probabilityAt(mid, 79));
  });

  it('takes the numeric lowest floor for the row’s itemLevelMin, though the canonically first entry is higher (FR-36)', () => {
    const nine = atFloor(chase('Bows'), 9);
    const seventyFive = atFloor(chase('Bows', FILLER), 75);
    // Canonical keys compare floors as text, so "75" sorts before "9".
    expect(compareCanonicalKeys(canonicalKey(seventyFive), canonicalKey(nine))).toBeLessThan(0);
    expect(rowAt(79, [nine, seventyFive]).ranked?.itemLevelMin).toBe(9);
  });

  it('folds the provenance at `L`, not at an entry’s floor (AD-10, AD-17)', () => {
    const prior = { ...tierOf('explicit.stat_prior', 10, 80), weightSource: 'absent' as const };
    const weights = poolsFile(['weapon.bow', 'Bows', [[...POOLS[0], prior], POOLS[1]]]);
    expect(rowAt(79, [low], undefined, weights).ranked?.provenance).toBe('measured');
    expect(rowAt(82, [low], undefined, weights).ranked?.provenance).toBe('uniform-prior');
  });

  it('gives deep-equal results for equal inputs, `craftingItemLevel` included (NFR-3)', () => {
    const input = { tracked: [low, top], dataset: [published(low, priced(30))], weights: WEIGHTS, recipes: [GREATER], craftingItemLevel: 79 } as const;
    expect(rankCrafted(input)).toEqual(rankCrafted(input));
  });
});

describe('rank: a not-counted combination carries its reason (FR-38, FR-26)', () => {
  const low = atFloor(chase('Bows'), 75);
  /** Its only prefix tier is at 80, so the recipe cannot reach it at 79 though its floor admits it. */
  const high = atFloor(chase('Bows', HIGH), 75);

  it('marks an entry the recipe cannot reach at `L` as unreached, exactly where `recipeReach` is false', () => {
    if (classPools === undefined || high.kind !== 'crafted') {
      throw new Error('the fixture is a crafted Bows entry');
    }
    expect(recipeReach(classPools, high, greaterAt(79)).reached).toBe(false);
    expect(combinationOf(rowAt(79, [low, high]).ranked, high)?.notCounted).toEqual({ kind: 'unreached' });
    expect(recipeReach(classPools, high, greaterAt(82)).reached).toBe(true);
    expect(rowAt(82, [low, high]).ranked?.summands).toHaveLength(2);
  });

  it('leaves a counted combination unmarked and sorts the not-counted ones last', () => {
    const cheap = atFloor(chase('Bows', FILLER), 75);
    // `cheap` is pending and `high` is current, so by verdict alone `high` would sort first.
    const dataset = [published(low, priced(30)), published(high, priced(30))];
    const row = rowAt(79, [low, cheap, high], dataset).ranked;
    expect(combinationOf(row, cheap)).not.toHaveProperty('notCounted');
    expect(combinationOf(row, cheap)?.trust.verdict).toBe('pending');
    expect(combinationOf(row, high)?.trust.verdict).toBe('current');
    expect(row?.combinations.map((combination) => [combination.entryKey, combination.notCounted?.kind])).toEqual([
      [canonicalKey(cheap), undefined],
      [canonicalKey(high), 'unreached'],
    ]);
  });

  // I/O matrix: "Nothing counts, all broken".
  it('reads nothing-counts, not all-broken, when every entry is broken and none counts', () => {
    const tracked = [high];
    const dataset = tracked.map((entry) => published(entry, { state: 'unresolvable' }));
    expect(rowAt(79, tracked, dataset).unpriced?.trust).toEqual({ verdict: 'pending', reasons: [{ kind: 'nothing-counts', itemLevel: 79 }] });
    expect(rowAt(82, tracked, dataset).unpriced?.trust).toEqual({ verdict: 'broken', reasons: [{ kind: 'all-broken' }] });
  });
});

const atRawFloor = (baseTypeId: string, itemLevelMin: number): TrackedEntry => ({ ...raw(baseTypeId), itemLevelMin });

/** The entry keys of each raw-bearing group: ordering, below threshold, no listings, not yet synced, unresolvable. */
function keysAt(craftingItemLevel: CraftingItemLevel, tracked: readonly TrackedEntry[], dataset = tracked.map((entry) => published(entry, priced(1)))): string[][] {
  const result = ranked({ tracked, dataset, craftingItemLevel });
  const rawOrdering = result.ordering.filter((row) => row.kind === 'raw');
  return [rawOrdering, result.belowThreshold, result.noListings, result.notYetSynced, result.unresolvable].map((group) =>
    group.map((row) => row.entryKey),
  );
}

describe('rank: the Crafting Item Level caps the Raw Bases (FR-3, FR-38)', () => {
  // I/O matrix: "Raw Base".
  it('gives an identical row at 79 and 82 to a Raw Base at or below 79', () => {
    const base = atRawFloor('Gold Amulet', 1);
    const at = (craftingItemLevel: CraftingItemLevel) =>
      ranked({ tracked: [base], dataset: [published(base, priced(1))], craftingItemLevel }).ordering;
    expect(at(79)).toHaveLength(1);
    expect(at(79)).toEqual(at(82));
  });

  it('leaves a priced Raw Base above `L` out of the ordering at 79 and ranks it at 82', () => {
    const base = atRawFloor('Gold Amulet', 80);
    expect(keysAt(79, [base])).toEqual([[], [], [], [], []]);
    expect(keysAt(82, [base])[0]).toEqual([canonicalKey(base)]);
  });

  it('leaves a Raw Base above `L` out of every unranked group too', () => {
    const below = atRawFloor('Below', 82);
    const none = atRawFloor('None', 82);
    const unsynced = atRawFloor('Unsynced', 82);
    const broken = atRawFloor('Broken', 82);
    const tracked = [below, none, unsynced, broken];
    const dataset = [
      published(below, priced(0.01)),
      published(none, { state: 'no-listings' }),
      published(broken, { state: 'unresolvable' }),
    ];
    expect(keysAt(79, tracked, dataset)).toEqual([[], [], [], [], []]);
    expect(keysAt(82, tracked, dataset).flat()).toHaveLength(4);
  });

  it('keeps the floors at or below `L` of a base tracked at 68, 75 and 83', () => {
    const floors = [68, 75, 83].map((floor) => atRawFloor('Gold Amulet', floor));
    const kept = floors.slice(0, 2).map((entry) => canonicalKey(entry)).toSorted(compareCanonicalKeys);
    expect(keysAt(79, floors)[0]?.toSorted(compareCanonicalKeys)).toEqual(kept);
    expect(keysAt(82, floors)[0]?.toSorted(compareCanonicalKeys)).toEqual(kept);
  });
});
