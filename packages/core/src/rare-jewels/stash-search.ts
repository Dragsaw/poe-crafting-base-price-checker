import { compareByCodeUnit } from '@poe/contracts';
import type { RareJewelType } from '@poe/contracts';

import type { JewelPool } from './jewel-pool.ts';
import { activeTriples, assertThreshold, trustOfTriple } from './priced-triples.ts';
import type { RareJewelFilter, RareJewelInput } from './priced-triples.ts';
import { searchPieces } from './search-pieces.ts';
import { MAX_CHARACTERS } from './stash-search/compose-groups.ts';
import type { Composition } from './stash-search/compose-groups.ts';
import { goodGroups } from './stash-search/good-groups.ts';
import { jackpotGroups } from './stash-search/jackpot-groups.ts';
import { legalKinds } from './stash-search/legal-kinds.ts';
import type { LegalKinds } from './stash-search/legal-kinds.ts';
import { searchSpace } from './stash-search/search-space.ts';
import type { SearchSpace } from './stash-search/search-space.ts';
import { countKinds, isFoundInEachWording } from './stash-search/text-check.ts';
import type { KindCounts } from './stash-search/text-check.ts';

/** The two stash searches of one jewel type (AD-53). Real triple prices only, never a Jackpot Score (INV-10). */

/** A triple at or above this price is a jackpot (OQ-55). */
export const JACKPOT_LIMIT_DIVINE = 10;
/** The share of marked kinds that has to be worth the Payout Threshold (OQ-56). */
export const GOOD_SEARCH_SHARE = 1 / 5;

/** One active triple of the jewel type. `priceDivine` is absent without a price in the active league (INV-8, INV-12). */
export interface StashSearchTriple {
  readonly entryKey: string;
  readonly statIds: readonly string[];
  readonly priceDivine?: number;
  /** The price has a trust mark. A text ignores it, and the craft chances mark their figures with it (AD-54). */
  readonly isRough?: boolean;
}

/** A triple at or above the limit of its search. */
export type WorthTriple = StashSearchTriple & { readonly priceDivine: number };

export type StashSearch =
  | (KindCounts & {
      readonly state: 'ready';
      readonly text: string;
      /** The triples that the check proved, highest price first. */
      readonly found: readonly WorthTriple[];
      /** The other triples at or above the limit, highest price first (INV-24). */
      readonly leftOut: readonly WorthTriple[];
    })
  /** No triple has a price. */
  | { readonly state: 'no-price' }
  /** Triples have a price, and each one is below the limit. */
  | { readonly state: 'none-at-limit' }
  /** Triples are at the limit, and no text holds one of them within the limits of a text and, for Good, at the share. */
  | { readonly state: 'no-text'; readonly leftOut: readonly WorthTriple[] };

export interface StashSearches {
  readonly jackpot: StashSearch;
  readonly good: StashSearch;
  /** The triples without a price, which no search covers. */
  readonly unpricedCount: number;
}

interface WorthSet {
  readonly triples: readonly WorthTriple[];
  /** The modifier indexes of each triple, in the same order. A stat outside the pool has the index -1, which no jewel can hold. */
  readonly indexes: readonly (readonly number[])[];
  readonly worthKinds: readonly (readonly number[])[];
}

type GroupBuilder = (space: SearchSpace, prices: readonly number[], worthKinds: WorthSet['worthKinds']) => Composition | undefined;

interface Workshop {
  readonly pool: JewelPool;
  readonly kinds: LegalKinds;
  readonly pieces: ReturnType<typeof searchPieces>;
  readonly typeWord: string;
  readonly room: number;
}

const isPriced = (triple: StashSearchTriple): triple is WorthTriple => triple.priceDivine !== undefined;

function worthSet({ pool, kinds }: Workshop, priced: readonly WorthTriple[], limitDivine: number): WorthSet {
  const indexOf = new Map(pool.modifiers.map(({ statId }, index) => [statId, index]));
  const triples = priced
    .filter(({ priceDivine }) => priceDivine >= limitDivine)
    .toSorted((a, b) => b.priceDivine - a.priceDivine || compareByCodeUnit(a.entryKey, b.entryKey));
  const indexes = triples.map(({ statIds }) => statIds.map((statId) => indexOf.get(statId) ?? -1));
  return { triples, indexes, worthKinds: kinds.holding(indexes.filter((modifiers) => kinds.canHold(modifiers))) };
}

function textOf({ typeWord }: Workshop, { pieces }: SearchSpace, { groups }: Composition): string {
  const quoted = groups.map((group) => `"${group.pieces.map((piece) => pieces[piece]?.text ?? '').join('|')}"`);
  return [typeWord, ...quoted].join(' ');
}

function stashSearch(workshop: Workshop, priced: readonly WorthTriple[], limitDivine: number, build: GroupBuilder): StashSearch {
  const { pool, kinds, pieces } = workshop;
  if (priced.length === 0) {
    return { state: 'no-price' };
  }
  const { triples, indexes, worthKinds } = worthSet(workshop, priced, limitDivine);
  if (triples.length === 0) {
    return { state: 'none-at-limit' };
  }
  const hasPiece = (modifiers: readonly number[]): boolean => pieces.some((piece) => piece.modifiers.some((index) => modifiers.includes(index)));
  const holdable = triples
    .map(({ priceDivine }, at) => ({ priceDivine, modifiers: indexes[at] ?? [] }))
    .filter(({ modifiers }) => kinds.canHold(modifiers) && hasPiece(modifiers));
  const space = searchSpace(pool, pieces, holdable.map(({ modifiers }) => modifiers));
  const composition = build(space, holdable.map(({ priceDivine }) => priceDivine), worthKinds);
  if (composition === undefined) {
    return { state: 'no-text', leftOut: triples };
  }
  const text = textOf(workshop, space, composition);
  const verdicts = triples.map((_, at) => kinds.canHold(indexes[at] ?? []) && isFoundInEachWording(text, pool, indexes[at] ?? []));
  return {
    state: 'ready',
    text,
    found: triples.filter((_, at) => verdicts[at] === true),
    leftOut: triples.filter((_, at) => verdicts[at] !== true),
    ...countKinds(text, pool, kinds, worthKinds),
  };
}

/** Both searches for the triples that the caller gives. `threshold` is the Payout Threshold, in Divine. */
export function stashSearches(pool: JewelPool, triples: readonly StashSearchTriple[], threshold: number): StashSearches {
  assertThreshold(threshold);
  const typeWord = pool.jewelType.toLowerCase();
  const workshop: Workshop = { pool, kinds: legalKinds(pool), pieces: searchPieces(pool), typeWord, room: MAX_CHARACTERS - typeWord.length };
  const { room } = workshop;
  const priced = triples.filter((triple) => isPriced(triple));
  return {
    jackpot: stashSearch(workshop, priced, JACKPOT_LIMIT_DIVINE, (space) => jackpotGroups(space, room)),
    good: stashSearch(workshop, priced, threshold, (space, prices, worthKinds) =>
      goodGroups(space, { prices, worthKinds, share: GOOD_SEARCH_SHARE, room }),
    ),
    unpricedCount: triples.length - priced.length,
  };
}

/** A search covers every build, so no filter of the page applies (OQ-57). */
const NO_FILTER: RareJewelFilter = { archetypeTags: [], statIds: [], threshold: 0 };

/** Every active triple of one type. */
export function stashSearchTriples(input: Omit<RareJewelInput, 'filter' | 'weights'>, jewelType: RareJewelType): readonly StashSearchTriple[] {
  const unfiltered = { ...input, filter: NO_FILTER };
  return activeTriples(unfiltered)
    .values()
    .filter(({ entry }) => entry.jewelType === jewelType)
    .map((triple) => ({
      entryKey: triple.entryKey,
      statIds: triple.entry.statIds,
      ...(triple.price.state === 'priced' && {
        priceDivine: triple.price.observation.priceDivine,
        ...(trustOfTriple(triple, unfiltered).verdict !== 'current' && { isRough: true }),
      }),
    }))
    .toArray();
}
