import { rareJewelCanonicalKey } from '@poe/contracts';
import type {
  DatasetEntry,
  PriceState,
  PriceTrust,
  RareJewelTrackedEntry,
  RareJewelTrackedFile,
  RareJewelType,
  WeightsFile,
} from '@poe/contracts';

import { assertClock, emptySearchInLeague, entryTrust, resolvedPrice } from '../price-trust.ts';

/** The one reading of the input, the filters and the price state for every rare-jewels view (AD-49). */

/** An absent `jewelType` or an empty list filters nothing (PA-6). */
export interface RareJewelFilter {
  readonly jewelType?: RareJewelType;
  readonly archetypeTags: readonly string[];
  readonly statIds: readonly string[];
  /** The Payout Threshold, in Divine. */
  readonly threshold: number;
}

export interface RareJewelInput {
  readonly tracked: Pick<RareJewelTrackedFile, 'archetypes' | 'entries'>;
  readonly dataset: readonly DatasetEntry[];
  readonly activeLeague: string;
  /** ISO-8601, the clock that the trust verdicts read ages against (AD-10). */
  readonly now: string;
  readonly filter: RareJewelFilter;
  /** Only the jackpot inference reads it; the leaderboard and the synergy summary ignore it (AD-49). */
  readonly weights?: WeightsFile;
}

export type ActiveRareJewelEntry = RareJewelTrackedEntry & { readonly status: 'active' };

/** One active triple with its price state in the active league. */
export interface ActiveTriple {
  readonly entry: ActiveRareJewelEntry;
  /** The canonical key, which is also the dataset key (AD-47). */
  readonly entryKey: string;
  readonly price: PriceState;
  /** The dataset entry, holding `price` in place of its published state. */
  readonly published: DatasetEntry | undefined;
}

/** What the *tried* clock and the link rule of AD-51 need. */
export type RareJewelSearchFields = Readonly<Pick<DatasetEntry, 'lastAttemptedAt' | 'lastSearchId' | 'lastSearchLeague'>>;

function isActive(entry: RareJewelTrackedEntry): entry is ActiveRareJewelEntry {
  return entry.status === 'active';
}

function priceInLeague(published: DatasetEntry | undefined, activeLeague: string): PriceState {
  return resolvedPrice(published && { ...published, price: emptySearchInLeague(published, activeLeague) }, activeLeague);
}

/** `rank`'s own rule: a `NaN` threshold would empty every view without a word. */
export function assertThreshold(threshold: number): void {
  if (!Number.isFinite(threshold) || threshold < 0) {
    throw new RangeError(`rare jewels: threshold must be a finite number >= 0, got ${String(threshold)}`);
  }
}

/** Every active triple by its canonical key, before any filter (INV-19). */
export function activeTriples({ tracked, dataset, activeLeague, now, filter }: RareJewelInput): ReadonlyMap<string, ActiveTriple> {
  assertClock(now);
  assertThreshold(filter.threshold);
  const byKey = new Map(dataset.map((published) => [published.entryKey, published]));
  const triples = new Map<string, ActiveTriple>();
  for (const entry of tracked.entries) {
    if (!isActive(entry)) {
      continue;
    }
    const entryKey = rareJewelCanonicalKey(entry);
    const published = byKey.get(entryKey);
    const price = priceInLeague(published, activeLeague);
    triples.set(entryKey, { entry, entryKey, price, published: published && { ...published, price } });
  }
  return triples;
}

/** No price, and no answered search in the active league. An `unresolvable` triple is not one, because no pass can search it. */
export function isNotYetSearched({ price, published }: ActiveTriple, activeLeague: string): boolean {
  return price.state === 'not-yet-synced' && published?.lastSearchLeague !== activeLeague;
}

/** Reads the resolved state, so the verdict and the price state never disagree. */
export function trustOfTriple({ entry, published }: ActiveTriple, { activeLeague, now }: RareJewelInput): PriceTrust {
  return entryTrust(entry, published, activeLeague, now);
}

/** Only the fields that the dataset entry carries. */
export function searchFieldsOf({ published }: ActiveTriple): RareJewelSearchFields {
  return {
    ...(published?.lastAttemptedAt !== undefined && { lastAttemptedAt: published.lastAttemptedAt }),
    ...(published?.lastSearchId !== undefined && { lastSearchId: published.lastSearchId }),
    ...(published?.lastSearchLeague !== undefined && { lastSearchLeague: published.lastSearchLeague }),
  };
}

export function isOfChosenType(jewelType: RareJewelType, filter: RareJewelFilter): boolean {
  return filter.jewelType === undefined || filter.jewelType === jewelType;
}

/** Any chosen archetype is enough (PA-6). */
export function hasChosenArchetype(archetypeTags: readonly string[], filter: RareJewelFilter): boolean {
  return filter.archetypeTags.length === 0 || filter.archetypeTags.some((tag) => archetypeTags.includes(tag));
}

/** Every chosen modifier is needed (PA-6). */
export function hasChosenModifiers(statIds: readonly string[], filter: RareJewelFilter): boolean {
  return filter.statIds.every((statId) => statIds.includes(statId));
}
