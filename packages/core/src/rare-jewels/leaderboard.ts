import { compareByCodeUnit } from '@poe/contracts';
import type { NotYetSyncedReason, PriceObservation, PriceTrust } from '@poe/contracts';

import { activeTriples, hasChosenArchetype, hasChosenModifiers, isOfChosenType, searchFieldsOf, trustOfTriple } from './priced-triples.ts';
import type { ActiveRareJewelEntry, ActiveTriple, RareJewelFilter, RareJewelInput, RareJewelSearchFields } from './priced-triples.ts';

/** An active triple without a price in the active league; it has no figure at all (INV-8). */
export interface RareJewelUnpriced extends RareJewelSearchFields {
  readonly entry: ActiveRareJewelEntry;
  readonly entryKey: string;
  readonly trust: PriceTrust;
}

export interface RareJewelNotYetSynced extends RareJewelUnpriced {
  readonly reason: NotYetSyncedReason;
}

export interface RareJewelRow extends RareJewelUnpriced {
  readonly observation: PriceObservation;
}

/** Counts of the active triples before any filter. */
export interface RareJewelCounts {
  readonly active: number;
  readonly priced: number;
  /** No price, and no answered search in the active league. An `unresolvable` triple is not one, because no pass can search it. */
  readonly notYetSearched: number;
}

export interface RareJewelLeaderboard {
  readonly rows: readonly RareJewelRow[];
  readonly noListings: readonly RareJewelUnpriced[];
  readonly notYetSynced: readonly RareJewelNotYetSynced[];
  readonly unresolvable: readonly RareJewelUnpriced[];
  readonly counts: RareJewelCounts;
}

interface Groups {
  readonly rows: RareJewelRow[];
  readonly noListings: RareJewelUnpriced[];
  readonly notYetSynced: RareJewelNotYetSynced[];
  readonly unresolvable: RareJewelUnpriced[];
}

function compareKeys(left: RareJewelUnpriced, right: RareJewelUnpriced): number {
  return compareByCodeUnit(left.entryKey, right.entryKey);
}

function compareRows(left: RareJewelRow, right: RareJewelRow): number {
  return (
    right.observation.priceDivine - left.observation.priceDivine ||
    right.observation.sampleSize - left.observation.sampleSize ||
    compareKeys(left, right)
  );
}

function isChosen({ entry }: ActiveTriple, filter: RareJewelFilter): boolean {
  return (
    isOfChosenType(entry.jewelType, filter) &&
    hasChosenArchetype(entry.archetypeTags, filter) &&
    hasChosenModifiers(entry.statIds, filter)
  );
}

/** The threshold removes rows only: a triple without a price has nothing to compare. */
function group(triple: ActiveTriple, input: RareJewelInput, groups: Groups): void {
  const { entry, entryKey, price } = triple;
  const base = (): RareJewelUnpriced => ({ entry, entryKey, trust: trustOfTriple(triple, input), ...searchFieldsOf(triple) });
  switch (price.state) {
    case 'priced': {
      if (price.observation.priceDivine >= input.filter.threshold) {
        groups.rows.push({ ...base(), observation: price.observation });
      }
      return;
    }
    case 'no-listings': {
      groups.noListings.push(base());
      return;
    }
    case 'not-yet-synced': {
      groups.notYetSynced.push({ ...base(), reason: price.reason });
      return;
    }
    case 'unresolvable': {
      groups.unresolvable.push(base());
    }
  }
}

/** The 3-Mod Leaderboard, and the triples without a price by price state (AD-49). */
export function rankRareJewels(input: RareJewelInput): RareJewelLeaderboard {
  const triples = activeTriples(input);
  const groups: Groups = { rows: [], noListings: [], notYetSynced: [], unresolvable: [] };
  let priced = 0;
  let notYetSearched = 0;
  for (const triple of triples.values()) {
    priced += Number(triple.price.state === 'priced');
    notYetSearched += Number(
      triple.price.state === 'not-yet-synced' && triple.published?.lastSearchLeague !== input.activeLeague,
    );
    if (isChosen(triple, input.filter)) {
      group(triple, input, groups);
    }
  }
  return {
    rows: groups.rows.toSorted(compareRows),
    noListings: groups.noListings.toSorted(compareKeys),
    notYetSynced: groups.notYetSynced.toSorted(compareKeys),
    unresolvable: groups.unresolvable.toSorted(compareKeys),
    counts: { active: triples.size, priced, notYetSearched },
  };
}
