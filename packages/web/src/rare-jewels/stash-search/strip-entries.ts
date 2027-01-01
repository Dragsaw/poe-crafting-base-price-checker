import { RareJewelTypeSchema, type RareJewelType } from '@poe/contracts';
import { JACKPOT_LIMIT_DIVINE } from '@poe/core';

import { coverageText, jackpotGapText, noAccurateText, noneAtLimitText, noPriceText, type SearchName } from './stash-search-copy';
import type { SearchState, StashSearchBoard } from './use-stash-searches';

/** One button of the strip. */
export interface StripEntry {
  readonly key: string;
  readonly jewelType: RareJewelType;
  readonly name: SearchName;
  readonly search: SearchState;
  /** The triples of the type that no search covers. */
  readonly unpricedCount: number;
  /** Set while the search is ready. */
  readonly offer?: { readonly text: string; readonly coverage: string };
}

export interface StripRow {
  readonly name: SearchName;
  /** In Divine. */
  readonly limit: number;
  readonly entries: readonly StripEntry[];
}

function entryOf(byType: StashSearchBoard['byType'], jewelType: RareJewelType, name: SearchName, limit: number): StripEntry {
  const searches = byType[jewelType];
  const { unpricedCount } = searches;
  const search = searches[name];
  const offer = search.state === 'ready' ? { text: search.text, coverage: coverageText({ jewelType, name, search, limit, unpricedCount }) } : undefined;
  return { key: `${name}-${jewelType}`, jewelType, name, search, unpricedCount, offer };
}

export function stripRows(byType: StashSearchBoard['byType'], threshold: number): readonly StripRow[] {
  return ([['jackpot', JACKPOT_LIMIT_DIVINE], ['good', threshold]] as const).map(([name, limit]) => ({
    name,
    limit,
    entries: RareJewelTypeSchema.options.map((jewelType) => entryOf(byType, jewelType, name, limit)),
  }));
}

/** Why a button is off, and what a Jackpot leaves out. Each line shows at all times. */
export function reasonLines(rows: readonly StripRow[]): readonly string[] {
  const entries = rows.flatMap((row) => row.entries);
  const noPrice = new Set(entries.filter(({ search }) => search.state === 'no-price').map(({ jewelType }) => jewelType));
  return [
    ...(noPrice.size === 0 ? [] : [noPriceText([...noPrice])]),
    ...rows.flatMap(({ limit, entries: inRow }) =>
      inRow.flatMap(({ search, jewelType, unpricedCount }) => (search.state === 'none-at-limit' ? noneAtLimitText(jewelType, limit, unpricedCount) : [])),
    ),
    ...entries.flatMap(({ search, jewelType, name }) => (search.state === 'no-text' ? noAccurateText(jewelType, name) : [])),
    ...entries.flatMap(({ search, jewelType, name }) => (name === 'jackpot' && search.state === 'ready' && search.leftOut.length > 0 ? jackpotGapText(jewelType, search.leftOut) : [])),
  ];
}
