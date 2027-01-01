import { describe, expect, it } from 'vitest';

import { LEAGUE, OLD_LEAGUE, observation } from '../../rank/test-support.ts';
import type { JewelPool } from '../jewel-pool.ts';
import { JACKPOT_LIMIT_DIVINE, stashSearchTriples } from '../stash-search.ts';
import type { StashSearchTriple } from '../stash-search.ts';
import { seededRandom } from '../stash-search/seeded-random.ts';
import type { SeededRandom } from '../stash-search/seeded-random.ts';
import { smallPool, tripleAt } from '../stash-search/stash-test-support.ts';
import { inputOf, pricedInput, publishedAs, triple } from '../test-support.ts';
import { craftChances } from './craft-chances.ts';
import type { CraftChanceRow, CraftChances } from './craft-chances.ts';

/** The row of `'p0 s0'` or `'p0'`. */
function rowOf({ singles, pairs }: CraftChances, stats: string): CraftChanceRow {
  const found = [...singles, ...pairs].find(({ statIds }) => statIds.join(' ') === stats);
  if (found === undefined) {
    throw new Error(`no row for ${stats}`);
  }
  return found;
}

const keysOf = (rows: readonly CraftChanceRow[]): string[] => rows.map(({ statIds }) => statIds.join(' '));

const exactly = (share: number): CraftChanceRow['hit'] => ({ share, withoutRough: share, atMost: share });

describe('craftChances, the worked example of the PRD', () => {
  it('gives 50% when every modifier fits every other (E07-REQ-01)', () => {
    const { hit, jackpot } = rowOf(craftChances(smallPool(3, 3), [tripleAt('p0 p1 s0', 2)], 1), 'p0 s0');
    expect(hit.share).toBeCloseTo(0.5, 12);
    expect(jackpot).toEqual(exactly(0));
  });

  it('gives 37.5% when P2 and S2 exclude each other (E07-REQ-01)', () => {
    const pool = smallPool(3, 3, { excludedPairs: [['p1', 's1']] });
    expect(rowOf(craftChances(pool, [tripleAt('p0 p1 s0', 2)], 1), 'p0 s0').hit.share).toBeCloseTo(0.375, 12);
  });
});

describe('craftChances, the two limits', () => {
  it('counts a triple that costs exactly the limit (E07-REQ-01)', () => {
    const pool = smallPool(2, 2);
    expect(rowOf(craftChances(pool, [tripleAt('p0 p1 s0', 1)], 1), 'p0 s0')).toEqual({ statIds: ['p0', 's0'], hit: exactly(1), jackpot: exactly(0) });
    const atJackpot = craftChances(pool, [tripleAt('p0 p1 s0', JACKPOT_LIMIT_DIVINE)], 1);
    expect(rowOf(atJackpot, 'p0 s0')).toEqual({ statIds: ['p0', 's0'], hit: exactly(1), jackpot: exactly(1) });
  });

  it('counts a jackpot below the threshold as no hit (E07-REQ-01)', () => {
    const chances = craftChances(smallPool(2, 2), [tripleAt('p0 p1 s0', 12)], 20);
    expect(chances.threshold).toBe(20);
    expect(rowOf(chances, 'p0 s0')).toMatchObject({ hit: exactly(0), jackpot: exactly(1) });
  });

  it.each([NaN, -1])('refuses the threshold %s (E07-REQ-01)', (threshold) => {
    expect(() => craftChances(smallPool(2, 2), [], threshold)).toThrow(RangeError);
  });
});

describe('craftChances, the magic jewels', () => {
  it('has a row for each modifier and each pair of two slots, in the order of the pool (E07-REQ-02)', () => {
    const { jewelType, singles, pairs } = craftChances(smallPool(2, 2, { jewelType: 'Sapphire' }), [], 1);
    expect(jewelType).toBe('Sapphire');
    expect(keysOf(singles)).toEqual(['p0', 'p1', 's0', 's1']);
    expect(keysOf(pairs)).toEqual(['p0 s0', 'p0 s1', 'p1 s0', 'p1 s1']);
    expect([...singles, ...pairs].map(({ hit }) => hit)).toEqual(Array.from({ length: 8 }, () => exactly(0)));
  });

  it('has no row for an excluded pair (E07-REQ-02)', () => {
    const { pairs } = craftChances(smallPool(2, 2, { excludedPairs: [['p0', 's1']] }), [], 1);
    expect(keysOf(pairs)).toEqual(['p0 s0', 'p1 s0', 'p1 s1']);
  });

  it('keeps a pair without a hit at share 0 (E07-REQ-02)', () => {
    const chances = craftChances(smallPool(3, 3, { excludedPairs: [['p0', 'p2']] }), [tripleAt('p0 p1 s0', 2)], 1);
    expect(rowOf(chances, 'p2 s2').hit).toEqual(exactly(0));
  });

  it('finishes a jewel with fewer than four modifiers when none can join (E07-REQ-02)', () => {
    const chances = craftChances(smallPool(1, 2), [tripleAt('p0 s0 s1', 2)], 1);
    expect([...chances.singles, ...chances.pairs].map(({ hit }) => hit)).toEqual(Array.from({ length: 5 }, () => exactly(1)));
    expect(rowOf(craftChances(smallPool(1, 1), [], 1), 'p0 s0').hit).toEqual(exactly(0));
    expect(craftChances(smallPool(0, 0), [], 1)).toMatchObject({ singles: [], pairs: [] });
  });

  it('ignores a triple with a stat outside the pool (E07-REQ-02)', () => {
    const pool = smallPool(3, 3);
    const inside = [tripleAt('p0 p1 s0', 2)];
    expect(craftChances(pool, [...inside, tripleAt('p0 p1 x9', 50), tripleAt('p0 s1 x9')], 1)).toEqual(craftChances(pool, inside, 1));
  });
});

describe('craftChances, the upper bound', () => {
  it('leaves a triple without a price out of the share and counts it in the bound (INV-8, INV-25)', () => {
    const { hit, jackpot } = rowOf(craftChances(smallPool(3, 3), [tripleAt('p0 p1 s0')], 1), 'p0 s0');
    expect(hit.share).toBe(0);
    expect(hit.atMost).toBeCloseTo(0.5, 12);
    expect(jackpot).toEqual(hit);
  });

  it('keeps the bound at the share when each open jewel is a hit already (INV-25)', () => {
    const { hit, jackpot } = rowOf(craftChances(smallPool(3, 3), [tripleAt('p0 p1 s0', 2), tripleAt('p0 p1 s1')], 1), 'p0 s0');
    expect(hit.atMost).toBe(hit.share);
    expect(jackpot.share).toBe(0);
    expect(jackpot.atMost).toBeGreaterThan(0);
  });
});

describe('craftChances, the share without rough prices', () => {
  const rough = { ...tripleAt('p0 p1 s0', 12), isRough: true };

  it('leaves out the hits of a rough price, for each of the two limits alone', () => {
    const { hit, jackpot } = rowOf(craftChances(smallPool(2, 2), [rough, tripleAt('p0 p1 s1', 2)], 1), 'p0 s0');
    expect([hit, jackpot]).toEqual([exactly(1), { share: 1, withoutRough: 0, atMost: 1 }]);
  });

  it('keeps a jewel that also holds a hit with a current price', () => {
    const { hit } = rowOf(craftChances(smallPool(3, 3), [rough, tripleAt('p0 p1 s1', 2)], 1), 'p0 s0');
    expect(hit.share).toBeCloseTo(0.5, 12);
    expect(hit.withoutRough).toBeGreaterThan(0);
    expect(hit.withoutRough).toBeLessThan(hit.share);
  });
});

describe('craftChances, from the tracked list', () => {
  const entry = triple('', { statIds: ['p0', 'p1', 's0'] });
  const pool = smallPool(2, 2);

  it('counts a price of the old league as no price (INV-12)', () => {
    const input = inputOf([entry], [publishedAs(entry, { state: 'priced', observation: observation(5, OLD_LEAGUE) }, { lastSearchLeague: OLD_LEAGUE })]);
    expect(input.activeLeague).toBe(LEAGUE);
    expect(rowOf(craftChances(pool, stashSearchTriples(input, 'Ruby'), 1), 'p0 s0').hit).toEqual({ share: 0, withoutRough: 0, atMost: 1 });
  });

  it('reads the trust mark of a price, and of no other price (AD-54)', () => {
    const [thin, current] = [1, 50].map((sampleSize) => {
      const input = inputOf([entry], [publishedAs(entry, { state: 'priced', observation: { ...observation(5), sampleSize } })]);
      return rowOf(craftChances(pool, stashSearchTriples(input, 'Ruby'), 1), 'p0 s0').hit;
    });
    expect(thin).toEqual({ share: 1, withoutRough: 0, atMost: 1 });
    expect(current).toEqual(exactly(1));
  });

  it('leaves a pruned triple out, also with a price (INV-19)', () => {
    const hitOf = (input: ReturnType<typeof pricedInput>): CraftChanceRow['hit'] => rowOf(craftChances(pool, stashSearchTriples(input, 'Ruby'), 1), 'p0 s0').hit;
    expect(hitOf(pricedInput([[entry, 5]]))).toEqual(exactly(1));
    expect(hitOf(pricedInput([[{ ...entry, status: 'pruned', prunedReason: 'no market' }, 5]]))).toEqual(exactly(0));
  });
});

/** The second calculation: it follows each order of additions forwards, with a legality rule and a hit rule of its own. */
function naiveRow(pool: JewelPool, triples: readonly StashSearchTriple[], threshold: number, start: readonly string[]): CraftChanceRow {
  const slotOf = new Map(pool.modifiers.map(({ statId, slot }) => [statId, slot]));
  const canJoin = (held: readonly string[], next: string): boolean =>
    !held.includes(next) &&
    held.filter((statId) => slotOf.get(statId) === slotOf.get(next)).length < 2 &&
    pool.excludedPairs.every(([a, b]) => !(a === next && held.includes(b)) && !(b === next && held.includes(a)));
  const sums = { hit: 0, hitSure: 0, hitAtMost: 0, jackpot: 0, jackpotSure: 0, jackpotAtMost: 0 };
  const walk = (held: readonly string[], probability: number): void => {
    const nexts = pool.modifiers.map(({ statId }) => statId).filter((statId) => canJoin(held, statId));
    for (const next of nexts) {
      walk([...held, next], probability / nexts.length);
    }
    if (nexts.length > 0) {
      return;
    }
    const inside = triples.filter(({ statIds }) => statIds.every((statId) => held.includes(statId)));
    const prices = inside.map(({ priceDivine }) => priceDivine);
    const current = inside.filter(({ isRough }) => isRough !== true).map(({ priceDivine = -1 }) => priceDivine);
    const isOpen = prices.includes(undefined);
    const isHit = prices.some((price) => price !== undefined && price >= threshold);
    const isJackpot = prices.some((price) => price !== undefined && price >= 10);
    sums.hit += isHit ? probability : 0;
    sums.hitSure += current.some((price) => price >= threshold) ? probability : 0;
    sums.jackpotSure += current.some((price) => price >= 10) ? probability : 0;
    sums.hitAtMost += isHit || isOpen ? probability : 0;
    sums.jackpot += isJackpot ? probability : 0;
    sums.jackpotAtMost += isJackpot || isOpen ? probability : 0;
  };
  walk(start, 1);
  return { statIds: start, hit: { share: sums.hit, withoutRough: sums.hitSure, atMost: sums.hitAtMost }, jackpot: { share: sums.jackpot, withoutRough: sums.jackpotSure, atMost: sums.jackpotAtMost } };
}

interface RandomCase {
  readonly pool: JewelPool;
  readonly triples: readonly StashSearchTriple[];
}

/** Up to four modifiers in each slot, exclusions inside and across the slots, and prices from 0 to 20, rough or not, or none. */
function randomCase(random: SeededRandom): RandomCase {
  const { modifiers } = smallPool(Math.floor(random() * 5), Math.floor(random() * 5));
  const pairs = modifiers.flatMap(({ statId: a }, at) => modifiers.slice(at + 1).map(({ statId: b }) => [a, b] as const));
  const pool = smallPool(0, 0, { modifiers, excludedPairs: pairs.filter(() => random() < 0.2) });
  const known = [...modifiers.map(({ statId }) => statId), 'x9'];
  const sets = known.flatMap((a, at) => known.slice(at + 1).flatMap((b, step) => known.slice(at + step + 2).map((c) => `${a} ${b} ${c}`)));
  const tracked = sets.filter(() => random() < 0.3);
  return { pool, triples: tracked.map((stats) => (random() < 0.3 ? tripleAt(stats) : { ...tripleAt(stats, random() * 20), isRough: random() < 0.4 })) };
}

const figuresOf = ({ hit, jackpot }: CraftChanceRow): number[] => [hit.share, hit.withoutRough, hit.atMost, jackpot.share, jackpot.withoutRough, jackpot.atMost];

it('gives the chances of the naive second calculation on random small pools (E07-REQ-01)', () => {
  const random = seededRandom(7);
  let partial = 0;
  let roughOnly = 0;
  for (let round = 0; round < 200; round++) {
    const { pool, triples } = randomCase(random);
    const threshold = random() * 15;
    const { singles, pairs } = craftChances(pool, triples, threshold);
    for (const row of [...singles, ...pairs]) {
      const expected = figuresOf(naiveRow(pool, triples, threshold, row.statIds));
      const gaps = figuresOf(row).map((figure, at) => Math.abs(figure - (expected[at] ?? NaN)));
      expect(Math.max(...gaps), `round ${String(round)}, ${row.statIds.join(' ')}`).toBeLessThan(1e-12);
      partial += Number(row.hit.share > 0 && row.hit.share < row.hit.atMost && row.hit.atMost < 1);
      roughOnly += Number(row.hit.withoutRough > 0 && row.hit.withoutRough < row.hit.share);
    }
  }
  // Without these, the rounds would compare only zeros and ones.
  expect(partial).toBeGreaterThan(50);
  expect(roughOnly).toBeGreaterThan(50);
});

it('gives the same chances again, also for another order of the triples (E07-REQ-01)', () => {
  const { pool, triples } = randomCase(seededRandom(3));
  expect(craftChances(pool, triples.toReversed(), 5)).toEqual(craftChances(pool, triples, 5));
});
