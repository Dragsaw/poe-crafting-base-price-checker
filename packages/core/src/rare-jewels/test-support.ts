import { compareByCodeUnit, rareJewelCanonicalKey } from '@poe/contracts';
import type { DatasetEntry, PriceState, RareJewelTrackedEntry } from '@poe/contracts';

import { LEAGUE, NOW, priced } from '../rank/test-support.ts';
import type { RareJewelFilter, RareJewelInput } from './priced-triples.ts';

/** A stat id whose code-unit order follows its letter. */
export const stat = (letter: string): string => `explicit.stat_${letter}`;

/** An active `Ruby` triple of the stats that the three letters name. */
export function triple(letters: string, over: Partial<RareJewelTrackedEntry> = {}): RareJewelTrackedEntry {
  const [a = '', b = '', c = ''] = letters.split('').map((letter) => stat(letter)).toSorted(compareByCodeUnit);
  return { kind: 'rare-jewel-3mod', jewelType: 'Ruby', split: '2P+1S', statIds: [a, b, c], archetypeTags: ['melee'], status: 'active', ...over };
}

export const pruned = (letters: string): RareJewelTrackedEntry => triple(letters, { status: 'pruned', prunedReason: 'no market' });

export const keyOf = rareJewelCanonicalKey;

/** A dataset entry whose last search ran in the active league, unless `over` says otherwise. */
export function publishedAs(entry: RareJewelTrackedEntry, price: PriceState, over: Partial<DatasetEntry> = {}): DatasetEntry {
  return { entryKey: keyOf(entry), price, lastSearchLeague: LEAGUE, ...over };
}

/** Each tracked entry with its price in Divine; an entry without one is not in the dataset. */
export type PricedEntry = readonly [entry: RareJewelTrackedEntry, priceDivine?: number];

export function inputOf(
  entries: readonly RareJewelTrackedEntry[],
  dataset: readonly DatasetEntry[],
  filter: Partial<RareJewelFilter> = {},
): RareJewelInput {
  return {
    tracked: { archetypes: [], entries: [...entries] },
    dataset,
    activeLeague: LEAGUE,
    now: NOW,
    filter: { archetypeTags: [], statIds: [], threshold: 0, ...filter },
  };
}

export function pricedInput(items: readonly PricedEntry[], filter: Partial<RareJewelFilter> = {}): RareJewelInput {
  return inputOf(
    items.map(([entry]) => entry),
    items.flatMap(([entry, priceDivine]) => (priceDivine === undefined ? [] : [publishedAs(entry, priced(priceDivine))])),
    filter,
  );
}
