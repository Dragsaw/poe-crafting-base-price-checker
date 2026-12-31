import { compareByCodeUnit } from '@poe/contracts';
import type { PriceTrust, RareJewelType } from '@poe/contracts';

import { activeTriples, hasChosenArchetype, hasChosenModifiers, isOfChosenType, trustOfTriple } from './priced-triples.ts';
import type { ActiveTriple, RareJewelInput } from './priced-triples.ts';

/** The qualifying triples that an anchor needs to lead the `median` order (PA-5). */
export const MIN_SYNERGY_SUPPORT = 2;

const MAX_COMPLETIONS = 3;

export type RareJewelSynergyOrder = 'median' | 'count';

/** One modifier or one pair of one jewel type. A figure without input is an absent key (INV-8). */
export interface RareJewelSynergyAnchor {
  /** `[jewelType, ...statIds]`, serialised. */
  readonly anchorKey: string;
  readonly jewelType: RareJewelType;
  /** Sorted by code unit. */
  readonly statIds: readonly string[];
  readonly pricedCount: number;
  readonly qualifyingCount: number;
  /** Absent when no triple of the anchor has a price. */
  readonly hitRate?: number;
  /** The median of the qualifying prices; absent when none qualifies. */
  readonly medianDivine?: number;
  /** Absent when no triple qualifies. */
  readonly maxDivine?: number;
  /** The trust of the price that `maxDivine` shows; absent with it (AD-49). */
  readonly maxTrust?: PriceTrust;
  /** True when a middle price of the median is rough (AD-49). */
  readonly isMedianRough: boolean;
}

/** A third modifier for a pair. It shows one observed price, so it carries that price's trust (AD-10). */
export interface RareJewelCompletion {
  readonly statId: string;
  readonly entryKey: string;
  readonly priceDivine: number;
  readonly trust: PriceTrust;
}

export interface RareJewelPairAnchor extends RareJewelSynergyAnchor {
  readonly topCompletions: readonly RareJewelCompletion[];
}

export interface RareJewelSynergy {
  readonly singles: readonly RareJewelSynergyAnchor[];
  readonly pairs: readonly RareJewelPairAnchor[];
}

interface Qualifying {
  readonly triple: ActiveTriple;
  readonly priceDivine: number;
  readonly trust: PriceTrust;
}

interface Tally {
  readonly jewelType: RareJewelType;
  readonly statIds: readonly string[];
  pricedCount: number;
  readonly qualifying: Qualifying[];
}

/** The tallies of one modifier: its own, and one for each pair that it leads. */
interface SingleTally extends Tally {
  readonly pairs: Map<string, Tally>;
}

type Tallies = Map<RareJewelType, Map<string, SingleTally>>;

function getOrAdd<K, V>(map: Map<K, V>, key: K, create: () => V): V {
  const found = map.get(key);
  if (found !== undefined) {
    return found;
  }
  const created = create();
  map.set(key, created);
  return created;
}

/** The figures of a triple with a price, read once for all its tallies. */
function pricedOf(triple: ActiveTriple, input: RareJewelInput): Qualifying | undefined {
  return triple.price.state === 'priced'
    ? { triple, priceDivine: triple.price.observation.priceDivine, trust: trustOfTriple(triple, input) }
    : undefined;
}

function add(tally: Tally, priced: Qualifying | undefined, threshold: number): void {
  if (priced === undefined) {
    return;
  }
  tally.pricedCount += 1;
  if (priced.priceDivine >= threshold) {
    tally.qualifying.push(priced);
  }
}

/** The tracked file refuses unsorted `statIds` (AD-47), so each pair keeps the order of its anchor key. */
function addTriple(triple: ActiveTriple, input: RareJewelInput, tallies: Tallies): void {
  const { threshold } = input.filter;
  const priced = pricedOf(triple, input);
  const { jewelType, statIds } = triple.entry;
  const ofType = getOrAdd(tallies, jewelType, () => new Map<string, SingleTally>());
  for (const [index, statId] of statIds.entries()) {
    const single = getOrAdd(ofType, statId, () => ({ jewelType, statIds: [statId], pricedCount: 0, qualifying: [], pairs: new Map<string, Tally>() }));
    add(single, priced, threshold);
    const partners = statIds.slice(index + 1);
    for (const partner of partners) {
      add(getOrAdd(single.pairs, partner, () => ({ jewelType, statIds: [statId, partner], pricedCount: 0, qualifying: [] })), priced, threshold);
    }
  }
}

/** The two prices that the median rests on: one and the same for an odd count, none for an empty list. */
function middleOf(ascending: readonly number[]): readonly [lower: number, upper: number] | undefined {
  const upper = ascending[Math.floor(ascending.length / 2)];
  const lower = ascending[Math.ceil(ascending.length / 2) - 1];
  return upper === undefined || lower === undefined ? undefined : [lower, upper];
}

const isCurrent = ({ trust }: Qualifying): boolean => trust.verdict === 'current';

/** Of equal prices, a current one speaks for the figure; else the first entry key does. */
function trustOfPrice(qualifying: readonly Qualifying[], price: number): PriceTrust | undefined {
  const [first] = qualifying
    .filter(({ priceDivine }) => priceDivine === price)
    .toSorted((left, right) => Number(isCurrent(right)) - Number(isCurrent(left)) || compareByCodeUnit(left.triple.entryKey, right.triple.entryKey));
  return first?.trust;
}

function anchorOf({ jewelType, statIds, pricedCount, qualifying }: Tally): RareJewelSynergyAnchor {
  const prices = qualifying.map(({ priceDivine }) => priceDivine).toSorted((a, b) => a - b);
  const middle = middleOf(prices);
  const maxDivine = prices.at(-1);
  const maxTrust = maxDivine === undefined ? undefined : trustOfPrice(qualifying, maxDivine);
  return {
    anchorKey: JSON.stringify([jewelType, ...statIds]),
    jewelType,
    statIds,
    pricedCount,
    qualifyingCount: qualifying.length,
    ...(pricedCount > 0 && { hitRate: qualifying.length / pricedCount }),
    ...(middle !== undefined && { medianDivine: (middle[0] + middle[1]) / 2 }),
    ...(maxDivine !== undefined && { maxDivine }),
    ...(maxTrust !== undefined && { maxTrust }),
    isMedianRough: middle?.some((price) => trustOfPrice(qualifying, price)?.verdict !== 'current') ?? false,
  };
}

function topCompletionsOf({ statIds, qualifying }: Tally): RareJewelCompletion[] {
  return qualifying
    .flatMap(({ triple, priceDivine, trust }) =>
      triple.entry.statIds.filter((statId) => !statIds.includes(statId)).map((statId) => ({ statId, priceDivine, trust, entryKey: triple.entryKey })),
    )
    .toSorted((left, right) => right.priceDivine - left.priceDivine || compareByCodeUnit(left.statId, right.statId))
    .slice(0, MAX_COMPLETIONS);
}

/** Descending, an absent median last; a median of 0 is a figure. */
function compareMedians({ medianDivine: left }: RareJewelSynergyAnchor, { medianDivine: right }: RareJewelSynergyAnchor): number {
  return left === undefined || right === undefined ? Number(left === undefined) - Number(right === undefined) : right - left;
}

const isSupported = ({ qualifyingCount }: RareJewelSynergyAnchor): boolean => qualifyingCount >= MIN_SYNERGY_SUPPORT;

function compareAnchors(left: RareJewelSynergyAnchor, right: RareJewelSynergyAnchor, order: RareJewelSynergyOrder): number {
  const byCount = right.qualifyingCount - left.qualifyingCount;
  const byFigures =
    order === 'count'
      ? byCount || compareMedians(left, right)
      : Number(isSupported(right)) - Number(isSupported(left)) || compareMedians(left, right) || byCount;
  return byFigures || compareByCodeUnit(left.anchorKey, right.anchorKey);
}

/** The Mod-Synergy Summary (AD-49). The modifier filter chooses anchors and never narrows the triples of one. */
// eslint-disable-next-line unicorn/name-replacements -- AD-49 fixes this name.
export function summariseModSynergy(input: RareJewelInput, order: RareJewelSynergyOrder = 'median'): RareJewelSynergy {
  const { filter } = input;
  const tallies: Tallies = new Map();
  for (const triple of activeTriples(input).values()) {
    if (isOfChosenType(triple.entry.jewelType, filter) && hasChosenArchetype(triple.entry.archetypeTags, filter)) {
      addTriple(triple, input, tallies);
    }
  }
  const singles = tallies.values().flatMap((ofType) => ofType.values()).toArray();
  const pairs = singles.flatMap((single) => single.pairs.values().toArray());
  const isChosen = ({ statIds }: Tally): boolean => hasChosenModifiers(statIds, filter);
  const compare = (left: RareJewelSynergyAnchor, right: RareJewelSynergyAnchor): number => compareAnchors(left, right, order);
  return {
    singles: singles.filter((tally) => isChosen(tally)).map((tally) => anchorOf(tally)).toSorted(compare),
    pairs: pairs
      .filter((tally) => isChosen(tally))
      .map((tally) => ({ ...anchorOf(tally), topCompletions: topCompletionsOf(tally) }))
      .toSorted(compare),
  };
}
