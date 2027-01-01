import type { RareJewelType } from '@poe/contracts';

import type { JewelPool } from '../jewel-pool.ts';
import { assertThreshold } from '../priced-triples.ts';
import { JACKPOT_LIMIT_DIVINE } from '../stash-search.ts';
import type { StashSearchTriple } from '../stash-search.ts';
import { legalKinds } from '../stash-search/legal-kinds.ts';

/** The half of the Craft tab that needs the jewel pool (AD-54). Plain data out, because it travels from a worker. */

/** From 0 to 1. `atMost` also counts the finished jewels that hold a triple without a price (INV-25). */
export interface CraftChance {
  readonly share: number;
  /** The share without the hits that only a rough price makes. */
  readonly withoutRough: number;
  readonly atMost: number;
}

export interface CraftChanceRow {
  /** One stat id, or `[prefix, suffix]`. */
  readonly statIds: readonly string[];
  readonly hit: CraftChance;
  readonly jackpot: CraftChance;
}

export interface CraftChances {
  readonly jewelType: RareJewelType;
  /** The Payout Threshold that the chances of a hit use, in Divine. */
  readonly threshold: number;
  readonly singles: readonly CraftChanceRow[];
  /** Each pair that one magic jewel can hold, also at share 0. */
  readonly pairs: readonly CraftChanceRow[];
}

type Outcome = Omit<CraftChanceRow, 'statIds'>;

const HIT = 1;
const JACKPOT = 2;
const NO_PRICE = 4;
/** A hit and a jackpot whose price has no trust mark. */
const SURE_HIT = 8;
const SURE_JACKPOT = 16;
const LEGAL = 32;

const chanceOf = (marks: number, any: number, sure: number): CraftChance => ({
  share: Number((marks & any) !== 0),
  withoutRough: Number((marks & sure) !== 0),
  atMost: Number((marks & (any | NO_PRICE)) !== 0),
});

/** The outcome of a finished jewel for each union of the marks of its triples. */
const OUTCOMES: readonly Outcome[] = Array.from({ length: LEGAL }, (_, marks) => ({
  hit: chanceOf(marks, HIT, SURE_HIT),
  jackpot: chanceOf(marks, JACKPOT, SURE_JACKPOT),
}));

const NOTHING: Outcome = { hit: chanceOf(0, HIT, SURE_HIT), jackpot: chanceOf(0, JACKPOT, SURE_JACKPOT) };

const outcomeOf = (facts: number): Outcome => OUTCOMES[facts & (LEGAL - 1)] ?? NOTHING;

/** The sums over the equally likely next modifiers of one set. */
interface Tally {
  ways: number;
  hit: number;
  hitSure: number;
  hitAtMost: number;
  jackpot: number;
  jackpotSure: number;
  jackpotAtMost: number;
}

const emptyTally = (): Tally => ({ ways: 0, hit: 0, hitSure: 0, hitAtMost: 0, jackpot: 0, jackpotSure: 0, jackpotAtMost: 0 });

function add(tally: Tally | undefined, { hit, jackpot }: Outcome): void {
  if (tally === undefined) {
    return;
  }
  tally.ways += 1;
  tally.hit += hit.share;
  tally.hitSure += hit.withoutRough;
  tally.hitAtMost += hit.atMost;
  tally.jackpot += jackpot.share;
  tally.jackpotSure += jackpot.withoutRough;
  tally.jackpotAtMost += jackpot.atMost;
}

/** The mean over the next modifiers, or `finished` when none can join. */
function averageOf({ ways, hit, hitSure, hitAtMost, jackpot, jackpotSure, jackpotAtMost }: Tally, finished: Outcome): Outcome {
  return ways === 0
    ? finished
    : {
        hit: { share: hit / ways, withoutRough: hitSure / ways, atMost: hitAtMost / ways },
        jackpot: { share: jackpot / ways, withoutRough: jackpotSure / ways, atMost: jackpotAtMost / ways },
      };
}

/** What is known of each set of three modifier indexes, in any order: 0 for a set that no jewel can hold. */
interface TripleFacts {
  readonly of: (a: number, b: number, c: number) => number;
  readonly mark: (a: number, b: number, c: number, bits: number) => void;
}

function tripleFacts(size: number): TripleFacts {
  const facts = new Uint8Array(size ** 3);
  const at = (first: number, second: number, third: number): number => (first * size + second) * size + third;
  return {
    of: (a, b, c) => facts[at(a, b, c)] ?? 0,
    mark: (a, b, c, bits) => {
      for (const index of [at(a, b, c), at(a, c, b), at(b, a, c), at(b, c, a), at(c, a, b), at(c, b, a)]) {
        facts[index] = (facts[index] ?? 0) | bits;
      }
    },
  };
}

function marksOf({ priceDivine, isRough = false }: StashSearchTriple, threshold: number): number {
  if (priceDivine === undefined) {
    return NO_PRICE;
  }
  const [hit, jackpot] = isRough ? [HIT, JACKPOT] : [HIT | SURE_HIT, JACKPOT | SURE_JACKPOT];
  return (priceDivine >= threshold ? hit : 0) | (priceDivine >= JACKPOT_LIMIT_DIVINE ? jackpot : 0);
}

function markTriples(facts: TripleFacts, { modifiers }: JewelPool, triples: readonly StashSearchTriple[], threshold: number): void {
  const indexOf = new Map(modifiers.map(({ statId }, index) => [statId, index]));
  for (const triple of triples) {
    const [a, b, c] = triple.statIds.map((statId) => indexOf.get(statId));
    if (a !== undefined && b !== undefined && c !== undefined) {
      facts.mark(a, b, c, marksOf(triple, threshold));
    }
  }
}

/** Every set of four is legal when its four sets of three are, so `facts` also decides the last step. */
function finishTriple(facts: TripleFacts, size: number, [a, b, c]: readonly [number, number, number]): Outcome {
  const held = facts.of(a, b, c);
  const tally = emptyTally();
  for (let next = 0; next < size; next++) {
    const [ab, ac, bc] = [facts.of(a, b, next), facts.of(a, c, next), facts.of(b, c, next)];
    if ((ab & ac & bc & LEGAL) !== 0) {
      add(tally, outcomeOf(held | ab | ac | bc));
    }
  }
  return averageOf(tally, outcomeOf(held));
}

/** The exact chances of each magic jewel of one Jewel Type. `threshold` is the Payout Threshold, in Divine. */
export function craftChances(pool: JewelPool, triples: readonly StashSearchTriple[], threshold: number): CraftChances {
  assertThreshold(threshold);
  const { jewelType, modifiers } = pool;
  const { canHold } = legalKinds(pool);
  const size = modifiers.length;
  const sets = modifiers.keys().toArray();
  const legalPairs = sets.flatMap((a) => sets.slice(a + 1).filter((b) => canHold([a, b])).map((b) => [a, b] as const));
  const legalTriples = legalPairs.flatMap(([a, b]) => sets.slice(b + 1).filter((c) => canHold([a, b, c])).map((c) => [a, b, c] as const));

  const facts = tripleFacts(size);
  for (const [a, b, c] of legalTriples) {
    facts.mark(a, b, c, LEGAL);
  }
  markTriples(facts, pool, triples, threshold);

  // From the largest sets down: each set gives its outcome to every set that is one modifier smaller.
  const ofPair = new Map(legalPairs.map(([a, b]) => [a * size + b, emptyTally()]));
  const ofSingle = modifiers.map(() => emptyTally());
  for (const triple of legalTriples) {
    const [a, b, c] = triple;
    const outcome = finishTriple(facts, size, triple);
    add(ofPair.get(a * size + b), outcome);
    add(ofPair.get(a * size + c), outcome);
    add(ofPair.get(b * size + c), outcome);
  }
  const pairs: CraftChanceRow[] = [];
  for (const [a, b] of legalPairs) {
    const outcome = averageOf(ofPair.get(a * size + b) ?? emptyTally(), NOTHING);
    add(ofSingle[a], outcome);
    add(ofSingle[b], outcome);
    const [left, right] = [modifiers[a], modifiers[b]];
    if (left?.slot === 'prefix' && right?.slot === 'suffix') {
      pairs.push({ statIds: [left.statId, right.statId], ...outcome });
    }
  }
  const singles = modifiers.map(({ statId }, index) => ({ statIds: [statId], ...averageOf(ofSingle[index] ?? emptyTally(), NOTHING) }));
  return { jewelType, threshold, singles, pairs };
}
