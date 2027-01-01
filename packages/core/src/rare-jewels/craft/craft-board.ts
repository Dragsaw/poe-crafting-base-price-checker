import { compareByCodeUnit, RareJewelTypeSchema } from '@poe/contracts';
import type { PriceState, PriceTrust, RareJewelType } from '@poe/contracts';

import { activeTriples, hasChosenArchetype, hasChosenModifiers, isNotYetSearched, isOfChosenType, trustOfTriple } from '../priced-triples.ts';
import type { ActiveTriple, RareJewelInput } from '../priced-triples.ts';
import type { CraftChanceRow, CraftChances } from './craft-chances.ts';

/** The half of the Craft tab that needs the filters and the clock (AD-54). */

/** A Jewel Type with a larger share of triples not yet searched is still being priced (PA-15). */
const STILL_PRICED_SHARE = 1 / 20;

const MAX_COMPLETIONS = 3;

/** Shares are compared in these steps, so that a rounding error hardly ever hides the second key of the order. */
const SHARE_STEP = 1e-12;

/** The other modifiers of one hit that holds the magic jewel. */
export interface CraftCompletion {
  readonly statIds: readonly string[];
  readonly entryKey: string;
  readonly priceDivine: number;
  readonly trust: PriceTrust;
}

export interface CraftBoardRow extends CraftChanceRow {
  readonly jewelType: RareJewelType;
  /** `[jewelType, ...statIds]`, serialised. */
  readonly rowKey: string;
  /** The dearest first. Empty when each known hit of the row leaves out one of its modifiers. */
  readonly completions: readonly CraftCompletion[];
  /** The active triples without a price that hold the magic jewel: each can still turn out to be a completion (INV-8). */
  readonly openCompletions: number;
}

export interface CraftBoardRows {
  readonly singles: readonly CraftBoardRow[];
  readonly pairs: readonly CraftBoardRow[];
}

export interface CraftBoardPart extends CraftBoardRows {
  /** A magic jewel passes the filters, with or without a chance. */
  readonly canHaveChoice: boolean;
}

/** A Jewel Type that is still being priced. The counts cover all its active triples, before any filter. */
export interface CraftBoardSection extends CraftBoardRows {
  /** It has a row, or a missing price can still give it one. No triple needs to hold both chosen modifiers: the craft adds two. */
  readonly canHaveRow: boolean;
  readonly jewelType: RareJewelType;
  readonly active: number;
  readonly priced: number;
}

export interface CraftBoard {
  /** The completely priced types, ranked together. */
  readonly ranked: CraftBoardPart;
  /** In the order Ruby, Emerald, Sapphire. */
  readonly unfinished: readonly CraftBoardSection[];
  /** Whether a magic jewel with one prefix and one suffix can hold the chosen modifiers, also without a chance of a hit. */
  readonly holdsChosen: boolean;
}

type PricedTriple = ActiveTriple & { readonly price: Extract<PriceState, { state: 'priced' }> };

const isPriced = (triple: ActiveTriple): triple is PricedTriple => triple.price.state === 'priced';

const priceOf = ({ price }: PricedTriple): number => price.observation.priceDivine;

function compareShares(left: number, right: number): number {
  return Math.round(right / SHARE_STEP) - Math.round(left / SHARE_STEP);
}

function compareRows(left: CraftBoardRow, right: CraftBoardRow): number {
  return (
    compareShares(left.hit.share, right.hit.share) ||
    compareShares(left.jackpot.share, right.jackpot.share) ||
    compareByCodeUnit(left.rowKey, right.rowKey)
  );
}

function completionsOf(statIds: readonly string[], holding: readonly ActiveTriple[], threshold: number, input: RareJewelInput): CraftCompletion[] {
  return holding
    .filter((triple) => isPriced(triple))
    .filter((triple) => priceOf(triple) >= threshold)
    .toSorted((left, right) => priceOf(right) - priceOf(left) || compareByCodeUnit(left.entryKey, right.entryKey))
    .slice(0, MAX_COMPLETIONS)
    .map((triple) => ({
      statIds: triple.entry.statIds.filter((statId) => !statIds.includes(statId)),
      entryKey: triple.entryKey,
      priceDivine: priceOf(triple),
      trust: trustOfTriple(triple, input),
    }));
}

/** A magic jewel that passes the filters, and the active triples that hold it. */
interface CraftCandidate {
  readonly chance: CraftChanceRow;
  readonly holding: readonly ActiveTriple[];
}

/** The rows of one type that pass the filters and can end in a hit, in no order. */
function partOf(input: RareJewelInput, triples: readonly ActiveTriple[], { jewelType, threshold, singles, pairs }: CraftChances): CraftBoardPart & Pick<CraftBoardSection, 'canHaveRow'> {
  const { filter } = input;
  const byStat = new Map<string, ActiveTriple[]>();
  for (const triple of triples) {
    for (const statId of triple.entry.statIds) {
      const withStat = byStat.get(statId) ?? [];
      withStat.push(triple);
      byStat.set(statId, withStat);
    }
  }
  const holdingOf = (statIds: readonly string[]): readonly ActiveTriple[] =>
    (byStat.get(statIds[0] ?? '') ?? []).filter(({ entry }) => statIds.every((statId) => entry.statIds.includes(statId)));
  // Without a choice, a pair also stays when it stands together in no triple.
  const isOfChosenBuild = (holding: readonly ActiveTriple[]): boolean =>
    filter.archetypeTags.length === 0 || holding.some(({ entry }) => hasChosenArchetype(entry.archetypeTags, filter));
  const candidatesOf = (rows: readonly CraftChanceRow[]): CraftCandidate[] =>
    rows
      .filter(({ statIds }) => hasChosenModifiers(statIds, filter))
      .map((chance) => ({ chance, holding: holdingOf(chance.statIds) }))
      .filter(({ holding }) => isOfChosenBuild(holding));
  const rowsFrom = (candidates: readonly CraftCandidate[]): CraftBoardRow[] =>
    candidates
      .filter(({ chance }) => chance.hit.share > 0)
      .map(({ chance, holding }) => ({
        ...chance,
        jewelType,
        rowKey: JSON.stringify([jewelType, ...chance.statIds]),
        completions: completionsOf(chance.statIds, holding, threshold, input),
        openCompletions: holding.filter((triple) => !isPriced(triple)).length,
      }));
  const ofSingles = candidatesOf(singles);
  const ofPairs = candidatesOf(pairs);
  const candidates = [...ofSingles, ...ofPairs];
  return {
    singles: rowsFrom(ofSingles),
    pairs: rowsFrom(ofPairs),
    canHaveChoice: candidates.length > 0,
    canHaveRow: candidates.some(({ chance }) => chance.hit.atMost > 0),
  };
}

function inOrder(parts: readonly CraftBoardPart[]): CraftBoardPart {
  return {
    singles: parts.flatMap(({ singles }) => singles).toSorted(compareRows),
    pairs: parts.flatMap(({ pairs }) => pairs).toSorted(compareRows),
    canHaveChoice: parts.some(({ canHaveChoice }) => canHaveChoice),
  };
}

/** The list of the Craft tab. Each item of `chances` is another type, and brings its own threshold: `filter.threshold` can already be newer (AD-54). */
export function craftBoard(input: RareJewelInput, chances: readonly CraftChances[]): CraftBoard {
  const triples = activeTriples(input).values().toArray();
  const ranked: CraftBoardPart[] = [];
  const unfinished: CraftBoardSection[] = [];
  const chosen = RareJewelTypeSchema.options
    .filter((jewelType) => isOfChosenType(jewelType, input.filter))
    .flatMap((jewelType) => chances.filter((ofType) => ofType.jewelType === jewelType));
  for (const ofType of chosen) {
    const { jewelType } = ofType;
    const active = triples.filter(({ entry }) => entry.jewelType === jewelType);
    if (active.length === 0) {
      continue;
    }
    const part = partOf(input, active, ofType);
    const priced = active.filter((triple) => isPriced(triple)).length;
    const notYetSearched = active.filter((triple) => isNotYetSearched(triple, input.activeLeague)).length;
    if (priced === 0 || notYetSearched / active.length > STILL_PRICED_SHARE) {
      unfinished.push({ jewelType, active: active.length, priced, canHaveRow: part.canHaveRow, singles: part.singles.toSorted(compareRows), pairs: part.pairs.toSorted(compareRows) });
    } else {
      ranked.push(part);
    }
  }
  return {
    ranked: inOrder(ranked),
    unfinished,
    holdsChosen: chosen.some(({ pairs }) => pairs.some(({ statIds }) => hasChosenModifiers(statIds, input.filter))),
  };
}
