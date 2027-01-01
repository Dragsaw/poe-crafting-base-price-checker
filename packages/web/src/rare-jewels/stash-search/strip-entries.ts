import { RareJewelTypeSchema, type RareJewelType } from '@poe/contracts';
import { JACKPOT_LIMIT_DIVINE } from '@poe/core';

import { coverageText, jackpotGapText, noAccurateText, noneAtLimitText, noPriceText, type ReadySearch, type SearchName } from './stash-search-copy';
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
  /** The coverage line before the threshold changed. It only keeps the height of the page. */
  readonly pastCoverage?: string;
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
  const coverageOf = (ready: ReadySearch): string => coverageText({ jewelType, name, search: ready, limit, unpricedCount });
  const offer = search.state === 'ready' ? { text: search.text, coverage: coverageOf(search) } : undefined;
  const pastCoverage = search.state === 'preparing' && search.last?.state === 'ready' ? coverageOf(search.last) : undefined;
  return { key: `${name}-${jewelType}`, jewelType, name, search, unpricedCount, offer, pastCoverage };
}

export function stripRows(byType: StashSearchBoard['byType'], threshold: number): readonly StripRow[] {
  return ([['jackpot', JACKPOT_LIMIT_DIVINE], ['good', threshold]] as const).map(([name, limit]) => ({
    name,
    limit,
    entries: RareJewelTypeSchema.options.map((jewelType) => entryOf(byType, jewelType, name, limit)),
  }));
}

/** False when each button is off for a reason of its own, so that the strip does not ask for a click that cannot work. */
export const canOffer = (rows: readonly StripRow[]): boolean =>
  rows.some(({ entries }) => entries.some(({ search }) => search.state === 'ready' || (search.state === 'preparing' && (search.last?.state ?? 'ready') === 'ready')));

interface ReasonLine {
  readonly text: string;
  /** A line of the threshold before, which only keeps its height until the new answer. */
  readonly isPast: boolean;
}

function offReason({ search, jewelType, name, unpricedCount }: StripEntry, limit: number): ReasonLine | undefined {
  const isPast = search.state === 'preparing';
  const state = isPast ? search.last?.state : search.state;
  if (state === 'none-at-limit') {
    return { text: noneAtLimitText(jewelType, name, { limit, unpricedCount }), isPast };
  }
  return state === 'no-text' ? { text: noAccurateText(jewelType, name), isPast } : undefined;
}

/** Why a button is off, and what a Jackpot leaves out. Each line shows at all times. */
export function reasonLines(rows: readonly StripRow[]): readonly ReasonLine[] {
  const entries = rows.flatMap((row) => row.entries);
  const noPrice = new Set(entries.filter(({ search }) => search.state === 'no-price').map(({ jewelType }) => jewelType));
  const gaps = entries.flatMap(({ search, jewelType, name }) => (name === 'jackpot' && search.state === 'ready' && search.leftOut.length > 0 ? jackpotGapText(jewelType, search.leftOut) : []));
  return [
    ...(noPrice.size === 0 ? [] : [{ text: noPriceText([...noPrice]), isPast: false }]),
    ...rows.flatMap(({ limit, entries: inRow }) => inRow.flatMap((entry) => offReason(entry, limit) ?? [])),
    ...gaps.map((text) => ({ text, isPast: false })),
  ];
}
