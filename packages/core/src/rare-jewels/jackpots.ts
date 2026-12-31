import { compareByCodeUnit, rareJewelStatSlots } from '@poe/contracts';
import type { PriceState, PriceTrust, RareJewelStatSlots, RareJewelType, WeightsFile } from '@poe/contracts';

import { poolOf } from '../probability.ts';
import { rareJewelPairLegality } from './legality.ts';
import type { RareJewelModifier } from './legality.ts';
import { activeTriples, hasChosenArchetype, hasChosenModifiers, isOfChosenType, searchFieldsOf, trustOfTriple } from './priced-triples.ts';
import type { ActiveRareJewelEntry, ActiveTriple, RareJewelFilter, RareJewelInput, RareJewelSearchFields } from './priced-triples.ts';

type StatPair = readonly [string, string];
/** One value for each modifier of a set, always in the order p1, p2, s1, s2. */
type OfFour<T> = readonly [T, T, T, T];

export interface RareJewelJackpotConstituent extends RareJewelSearchFields {
  /** The modifier of the set that this triple does not hold. */
  readonly leftOutStatId: string;
  readonly entry: ActiveRareJewelEntry;
  readonly entryKey: string;
  readonly price: PriceState;
  readonly trust: PriceTrust;
}

export interface RareJewelJackpotLift {
  readonly statId: string;
  readonly lift: number;
}

/** A four-modifier set valued from its triples. No search prices it, so it is always inferred (INV-10). */
export interface RareJewelJackpot {
  /** `["rare-jewel-4mod", jewelType, p1, p2, s1, s2]`, serialised. */
  readonly jackpotKey: string;
  readonly jewelType: RareJewelType;
  /** Sorted by code unit, as `suffixStatIds` is. */
  readonly prefixStatIds: StatPair;
  readonly suffixStatIds: StatPair;
  readonly archetypeTags: readonly string[];
  readonly archetypeTagSource: 'intersection' | 'union';
  readonly inferred: true;
  /** The count of priced triples. At 3 the row is scarce. */
  readonly coverage: 3 | 4;
  readonly jackpotScoreDivine: number;
  readonly coherenceRatio: number;
  readonly constituents: OfFour<RareJewelJackpotConstituent>;
  /** Absent on a scarce row, because each lift needs all four prices. */
  readonly lift?: OfFour<RareJewelJackpotLift>;
}

/** The triples of one jewel type that share a stat pair in one slot, by their third stat. */
interface PairGroup {
  readonly pair: StatPair;
  readonly byThird: Map<string, ActiveTriple>;
}

interface TypeGroups {
  readonly byPrefixes: Map<string, PairGroup>;
  readonly bySuffixes: Map<string, PairGroup>;
}

interface JackpotSet {
  readonly jewelType: RareJewelType;
  readonly prefixes: StatPair;
  readonly suffixes: StatPair;
  /** At each index, the triple that leaves out the modifier of that index. */
  readonly triples: OfFour<ActiveTriple>;
}

/** What each row says of a triple, whatever the set. */
type TripleFacts = Omit<RareJewelJackpotConstituent, 'leftOutStatId'>;

type Figures = Pick<RareJewelJackpot, 'coverage' | 'jackpotScoreDivine' | 'coherenceRatio' | 'lift'>;

const SIGNIFICANT_DIGITS = 12;

/** Removes float error: equal prices give a lift of exactly 1, and a score at the threshold stays in. */
function rounded(figure: number): number {
  return Number(figure.toPrecision(SIGNIFICANT_DIGITS));
}

function geometricMean(prices: readonly number[]): number {
  let product = 1;
  for (const price of prices) {
    product *= price;
  }
  return product ** (1 / prices.length);
}

function getOrAdd<K, V>(map: Map<K, V>, key: K, create: () => V): V {
  const found = map.get(key);
  if (found !== undefined) {
    return found;
  }
  const created = create();
  map.set(key, created);
  return created;
}

const pairKey = (left: string, right: string): string => `${left}\n${right}`;

function addToGroup(groups: Map<string, PairGroup>, stats: readonly string[], third: string, triple: ActiveTriple): void {
  const [first, second] = stats;
  if (first === undefined || second === undefined) {
    return;
  }
  const group = getOrAdd(groups, pairKey(first, second), (): PairGroup => ({ pair: [first, second], byThird: new Map<string, ActiveTriple>() }));
  group.byThird.set(third, triple);
}

/** The slot comes from the archetype pools (AD-47); a triple with a stat of no single slot joins no group. */
function groupByPair(triples: Iterable<ActiveTriple>, slotOf: RareJewelStatSlots): ReadonlyMap<RareJewelType, TypeGroups> {
  const byType = new Map<RareJewelType, TypeGroups>();
  for (const triple of triples) {
    const { jewelType, statIds } = triple.entry;
    const prefixes = statIds.filter((statId) => slotOf(jewelType, statId) === 'prefix');
    const suffixes = statIds.filter((statId) => slotOf(jewelType, statId) === 'suffix');
    const groups = getOrAdd(byType, jewelType, () => ({ byPrefixes: new Map<string, PairGroup>(), bySuffixes: new Map<string, PairGroup>() }));
    const [prefix] = prefixes;
    const [suffix] = suffixes;
    if (suffix !== undefined && prefixes.length === 2) {
      addToGroup(groups.byPrefixes, prefixes, suffix, triple);
    } else if (prefix !== undefined && suffixes.length === 2) {
      addToGroup(groups.bySuffixes, suffixes, prefix, triple);
    }
  }
  return byType;
}

/** Each prefix pair with each pair of its suffixes, so a set forms once. */
function setsOfPrefixPair(jewelType: RareJewelType, { pair, byThird }: PairGroup, bySuffixes: ReadonlyMap<string, PairGroup>): JackpotSet[] {
  const [p1, p2] = pair;
  const ordered = [...byThird].toSorted(([left], [right]) => compareByCodeUnit(left, right));
  const sets: JackpotSet[] = [];
  for (const [index, [s1, withoutS2]] of ordered.entries()) {
    const later = ordered.slice(index + 1);
    for (const [s2, withoutS1] of later) {
      const ofSuffixes = bySuffixes.get(pairKey(s1, s2))?.byThird;
      const withoutP1 = ofSuffixes?.get(p2);
      const withoutP2 = ofSuffixes?.get(p1);
      if (withoutP1 !== undefined && withoutP2 !== undefined) {
        sets.push({ jewelType, prefixes: pair, suffixes: [s1, s2], triples: [withoutP1, withoutP2, withoutS1, withoutS2] });
      }
    }
  }
  return sets;
}

function jackpotSets(input: RareJewelInput): JackpotSet[] {
  const byType = groupByPair(activeTriples(input).values(), rareJewelStatSlots(input.tracked.archetypes));
  return [...byType].flatMap(([jewelType, { byPrefixes, bySuffixes }]) =>
    byPrefixes.values().flatMap((group) => setsOfPrefixPair(jewelType, group, bySuffixes)).toArray(),
  );
}

/** The positive prices, in constituent order; `undefined` when the states can give no row (INV-8, INV-20). */
function pricesOf(triples: OfFour<ActiveTriple>, shouldIncludeScarce: boolean): readonly number[] | undefined {
  const prices: number[] = [];
  for (const { price } of triples) {
    if (price.state === 'priced' && price.observation.priceDivine > 0) {
      prices.push(price.observation.priceDivine);
    } else if (price.state !== 'no-listings') {
      return undefined;
    }
  }
  const required = shouldIncludeScarce ? 3 : 4;
  return prices.length >= required ? prices : undefined;
}

/** The formulas of the PRD's *4-Mod Jackpot view*. */
function figuresOf(prices: readonly number[], [p1, p2]: StatPair, [s1, s2]: StatPair): Figures {
  const min = Math.min(...prices);
  const shared = {
    jackpotScoreDivine: rounded(Math.sqrt(min * geometricMean(prices))),
    coherenceRatio: rounded(min / Math.max(...prices)),
  };
  const [v1, v2, v3, v4] = prices;
  if (v1 === undefined || v2 === undefined || v3 === undefined || v4 === undefined) {
    return { coverage: 3, ...shared };
  }
  return {
    coverage: 4,
    ...shared,
    lift: [
      { statId: p1, lift: rounded(geometricMean([v2, v3, v4]) / v1) },
      { statId: p2, lift: rounded(geometricMean([v1, v3, v4]) / v2) },
      { statId: s1, lift: rounded(geometricMean([v1, v2, v4]) / v3) },
      { statId: s2, lift: rounded(geometricMean([v1, v2, v3]) / v4) },
    ],
  };
}

function tagsOf(triples: OfFour<ActiveTriple>): Pick<RareJewelJackpot, 'archetypeTags' | 'archetypeTagSource'> {
  const [first, ...others] = triples.map(({ entry }) => entry.archetypeTags);
  const common = (first ?? []).filter((tag) => others.every((tags) => tags.includes(tag)));
  return common.length > 0
    ? { archetypeTags: common.toSorted(compareByCodeUnit), archetypeTagSource: 'intersection' }
    : { archetypeTags: [...new Set(triples.flatMap(({ entry }) => entry.archetypeTags))].toSorted(compareByCodeUnit), archetypeTagSource: 'union' };
}

/** GM-15 and GM-16 over each pair of a set. A verdict scans the pools, so each pair keeps its own. */
function legalityOf(weights: WeightsFile | undefined): (set: JackpotSet) => boolean {
  if (weights === undefined) {
    return () => true;
  }
  const verdicts = new Map<RareJewelType, Map<string, Map<string, boolean>>>();
  const isLegalPair = (jewelType: RareJewelType, left: RareJewelModifier, right: RareJewelModifier): boolean => {
    const ofType = getOrAdd(verdicts, jewelType, () => new Map<string, Map<string, boolean>>());
    const ofLeft = getOrAdd(ofType, left.statId, () => new Map<string, boolean>());
    return getOrAdd(ofLeft, right.statId, () => {
      const lookup = poolOf(weights, 'jewel', jewelType);
      const verdict = lookup.ok ? rareJewelPairLegality(lookup.pools, left, right) : 'unknown';
      return verdict === 'legal' || verdict === 'unknown';
    });
  };
  return ({ jewelType, prefixes, suffixes }) => {
    const modifiers: readonly RareJewelModifier[] = [
      ...prefixes.map((statId) => ({ slot: 'prefix' as const, statId })),
      ...suffixes.map((statId) => ({ slot: 'suffix' as const, statId })),
    ];
    return modifiers.every((left, index) => modifiers.slice(index + 1).every((right) => isLegalPair(jewelType, left, right)));
  };
}

function constituentsOf({ prefixes, suffixes, triples }: JackpotSet, factsOf: (triple: ActiveTriple) => TripleFacts): RareJewelJackpot['constituents'] {
  const [withoutP1, withoutP2, withoutS1, withoutS2] = triples;
  return [
    { leftOutStatId: prefixes[0], ...factsOf(withoutP1) },
    { leftOutStatId: prefixes[1], ...factsOf(withoutP2) },
    { leftOutStatId: suffixes[0], ...factsOf(withoutS1) },
    { leftOutStatId: suffixes[1], ...factsOf(withoutS2) },
  ];
}

/** The row of a set, or `undefined` when a filter leaves it out. */
function rowOf(set: JackpotSet, prices: readonly number[], filter: RareJewelFilter, factsOf: (triple: ActiveTriple) => TripleFacts): RareJewelJackpot | undefined {
  const { jewelType, prefixes, suffixes, triples } = set;
  if (!isOfChosenType(jewelType, filter) || !hasChosenModifiers([...prefixes, ...suffixes], filter)) {
    return undefined;
  }
  const figures = figuresOf(prices, prefixes, suffixes);
  if (figures.jackpotScoreDivine < rounded(filter.threshold)) {
    return undefined;
  }
  const tags = tagsOf(triples);
  if (!hasChosenArchetype(tags.archetypeTags, filter)) {
    return undefined;
  }
  return {
    jackpotKey: JSON.stringify(['rare-jewel-4mod', jewelType, ...prefixes, ...suffixes]),
    jewelType,
    prefixStatIds: prefixes,
    suffixStatIds: suffixes,
    ...tags,
    inferred: true,
    ...figures,
    constituents: constituentsOf(set, factsOf),
  };
}

function compareJackpots(left: RareJewelJackpot, right: RareJewelJackpot): number {
  return (
    right.coverage - left.coverage ||
    right.jackpotScoreDivine - left.jackpotScoreDivine ||
    right.coherenceRatio - left.coherenceRatio ||
    compareByCodeUnit(left.jackpotKey, right.jackpotKey)
  );
}

/** The 4-Mod Jackpot view (AD-49). `shouldIncludeScarce` adds the sets with three prices and one proven empty search. */
// eslint-disable-next-line unicorn/name-replacements -- AD-49 fixes this name.
export function inferFourModJackpots(input: RareJewelInput, shouldIncludeScarce = false): readonly RareJewelJackpot[] {
  const isLegal = legalityOf(input.weights);
  const facts = new Map<ActiveTriple, TripleFacts>();
  // One triple is in many sets, so its trust is derived once.
  const factsOf = (triple: ActiveTriple): TripleFacts =>
    getOrAdd(facts, triple, () => ({
      entry: triple.entry,
      entryKey: triple.entryKey,
      price: triple.price,
      trust: trustOfTriple(triple, input),
      ...searchFieldsOf(triple),
    }));
  const rows: RareJewelJackpot[] = [];
  for (const set of jackpotSets(input)) {
    const prices = pricesOf(set.triples, shouldIncludeScarce);
    const row = prices !== undefined && isLegal(set) ? rowOf(set, prices, input.filter, factsOf) : undefined;
    if (row !== undefined) {
      rows.push(row);
    }
  }
  return rows.toSorted(compareJackpots);
}
