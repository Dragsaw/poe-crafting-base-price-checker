import { PrunedReasonSchema } from '@poe/contracts';
import type { RareJewelArchetype, RareJewelStatus } from '@poe/contracts';
import { z } from 'zod';

import { pairsOf, tripleOf } from './candidates.ts';
import type { QuestionId } from './questions.ts';

/** The decision of each triple by fixed rules: first gate, hole-heal gate, exceptions (AD-52). */

export const THRESHOLDS = {
  noClash: 0.7,
  weakSynergy: 0.3,
  synergy: 0.7,
  healNoClash: 0.9,
  healSynergy: 0.55,
  healPartnerMean: 0.92,
} as const;

export type Scores = Readonly<Record<QuestionId, number>>;

export interface Decision {
  readonly status: RareJewelStatus;
  /** The `prunedReason` of a pruned triple. */
  readonly reason: string;
}

export type Decisions = ReadonlyMap<string, Decision>;

export function firstGate(scores: Scores): Decision {
  if (scores.no_clash < THRESHOLDS.noClash) {
    return { status: 'pruned', reason: 'mechanic_clash' };
  }
  if (scores.single_build_synergy < THRESHOLDS.weakSynergy) {
    return { status: 'pruned', reason: 'split_or_weak_synergy' };
  }
  return scores.single_build_synergy < THRESHOLDS.synergy
    ? { status: 'pruned', reason: 'borderline_synergy_below_0_70' }
    : { status: 'active', reason: 'jev_pass' };
}

interface Decimal {
  readonly digits: bigint;
  /** The value is `digits / 10 ** places`. */
  readonly places: number;
}

/** The shortest decimal form of a number from 0 to 1, which is how JSON wrote it; `1e-7` has an exponent. */
function decimalOf(value: number): Decimal {
  const [mantissa = '', exponent = '0'] = String(value).split('e', 2);
  const [whole = '', fraction = ''] = mantissa.split('.', 2);
  return { digits: BigInt(whole + fraction), places: fraction.length - Number(exponent) };
}

/** Exact: a floating-point sum misses the bound for some triples of the seed. */
export function isMeanAtLeast(values: readonly number[], bound: number): boolean {
  const decimals = values.map((value) => decimalOf(value));
  const limit = decimalOf(bound);
  const places = Math.max(limit.places, ...decimals.map((decimal) => decimal.places));
  const scaled = (decimal: Decimal): bigint => decimal.digits * 10n ** BigInt(places - decimal.places);
  let sum = 0n;
  for (const decimal of decimals) {
    sum += scaled(decimal);
  }
  return sum >= scaled(limit) * BigInt(values.length);
}

/** The keys of the four triples of each `2P+2S` set of an archetype. */
function quadruplesOf({ jewelType, prefixStatIds, suffixStatIds }: RareJewelArchetype): string[][] {
  const keyOf = (...stats: [string, string, string]): string => tripleOf(jewelType, stats).key;
  const suffixPairs = pairsOf(suffixStatIds);
  return pairsOf(prefixStatIds).flatMap(([p1, p2]) =>
    suffixPairs.map(([s1, s2]) => [keyOf(p1, p2, s1), keyOf(p1, p2, s2), keyOf(p1, s1, s2), keyOf(p2, s1, s2)]),
  );
}

interface Judged {
  readonly key: string;
  readonly scores: Scores;
  readonly decision: Decision;
}

/** The one pruned triple of a set, when it and its three partners meet the bounds of the hole-heal gate. */
function healedOf(set: readonly Judged[]): string | undefined {
  const pruned = set.filter(({ decision }) => decision.status === 'pruned');
  const [hole] = pruned;
  if (hole === undefined || pruned.length > 1) {
    return undefined;
  }
  const partners = set.filter((judged) => judged !== hole);
  const isHealed =
    set.every(({ scores }) => scores.no_clash >= THRESHOLDS.healNoClash) &&
    hole.scores.single_build_synergy >= THRESHOLDS.healSynergy &&
    isMeanAtLeast(partners.map(({ scores }) => scores.single_build_synergy), THRESHOLDS.healPartnerMean);
  return isHealed ? hole.key : undefined;
}

/** Both gates. A set with a triple outside `scores` is not legal, because `scores` holds every candidate. */
export function decide(archetypes: readonly RareJewelArchetype[], scores: ReadonlyMap<string, Scores>): Decisions {
  const first = new Map<string, Judged>();
  for (const [key, value] of scores) {
    first.set(key, { key, scores: value, decision: firstGate(value) });
  }
  const healed = new Set<string>();
  const quadruples = archetypes.flatMap((archetype) => quadruplesOf(archetype));
  for (const keys of quadruples) {
    const set = keys.map((key) => first.get(key)).filter((judged) => judged !== undefined);
    const key = set.length === keys.length ? healedOf(set) : undefined;
    if (key !== undefined) {
      healed.add(key);
    }
  }
  return new Map(
    [...first].map(([key, { decision }]) => [key, healed.has(key) ? { status: 'active', reason: '4mod_hole_heal' } : decision]),
  );
}

const KeySchema = z.string().min(1);
const ForcedPruneSchema = z.strictObject({ key: KeySchema, prunedReason: PrunedReasonSchema });

/** `exceptions.json`: canonical keys that the operator forces after both gates. */
export const ExceptionsSchema = z.strictObject({ active: z.array(KeySchema), pruned: z.array(ForcedPruneSchema) });

export type Exceptions = z.infer<typeof ExceptionsSchema>;

/** One message per key that is named twice or that is no candidate. */
export function exceptionProblems({ active, pruned }: Exceptions, candidateKeys: ReadonlySet<string>): string[] {
  const keys = [...active, ...pruned.map(({ key }) => key)];
  const repeated = new Set(keys.filter((key, index) => keys.indexOf(key) !== index));
  const unknown = new Set(keys.filter((key) => !candidateKeys.has(key)));
  return [
    ...repeated.values().map((key) => `exception ${key} is named twice; a key goes in one list, once`),
    ...unknown.values().map((key) => `exception ${key} is not a candidate`),
  ];
}

export function applyExceptions(decisions: Decisions, { active, pruned }: Exceptions): Decisions {
  const forced = new Map(decisions);
  for (const key of active) {
    forced.set(key, { status: 'active', reason: 'exception' });
  }
  for (const { key, prunedReason } of pruned) {
    forced.set(key, { status: 'pruned', reason: prunedReason });
  }
  return forced;
}
