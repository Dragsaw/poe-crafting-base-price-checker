import { beforeAll, describe, expect, it } from 'vitest';

import type { JewelPool } from './jewel-pool.ts';
import { jewelText } from './jewel-text.ts';
import { GOOD_SEARCH_SHARE, JACKPOT_LIMIT_DIVINE, stashSearches, stashSearchTriples } from './stash-search.ts';
import type { StashSearch, StashSearches, StashSearchTriple } from './stash-search.ts';
import { legalKinds } from './stash-search/legal-kinds.ts';
import { committed, committedPool, JEWEL_TYPES, inventedTriples, readyOf } from './stash-search/stash-test-support.ts';
import { groupTests, isMarkedBy } from './stash-search/text-match.ts';

/** The stash searches over the committed list (pnpm test:data), first with INVENTED prices and then with the published ones. */

const THRESHOLD = 1;
/** The suffix of GM-70, which the Weights File does not list. */
const BARRIERS = 'explicit.stat_3102607795';

interface Case {
  readonly pool: JewelPool;
  readonly triples: readonly StashSearchTriple[];
  readonly searches: StashSearches;
  /** The triples with the prices of the committed dataset. */
  readonly live: readonly StashSearchTriple[];
}

const cases = new Map<string, Case>();

beforeAll(async () => {
  const data = await committed();
  for (const jewelType of JEWEL_TYPES) {
    const pool = committedPool(data, jewelType);
    const triples = inventedTriples(data, jewelType);
    cases.set(jewelType, { pool, triples, searches: stashSearches(pool, triples, THRESHOLD), live: stashSearchTriples(data.input, jewelType) });
  }
}, 60_000);

function caseOf(jewelType: string): Case {
  const found = cases.get(jewelType);
  if (found === undefined) {
    throw new Error(`no case for ${jewelType}`);
  }
  return found;
}

/** The whole text of a jewel with these modifiers. */
function itemOf({ modifiers }: JewelPool, statIds: readonly string[], jewelType: JewelPool['jewelType'], wordingAt: 0 | -1): string {
  return jewelText(
    jewelType,
    modifiers
      .filter(({ statId }) => statIds.includes(statId))
      .map(({ slot, affixName, wordings }) => ({ slot, affixName, line: wordings.at(wordingAt) ?? '' })),
  );
}

const sum = (list: readonly { readonly priceDivine: number }[]): number => list.reduce((total, { priceDivine }) => total + priceDivine, 0);

describe.each(JEWEL_TYPES)('with invented prices, the stash searches of %s', (jewelType) => {
  it('have a pool with a name and a text for each modifier (E06-REQ-05)', () => {
    const { modifiers } = caseOf(jewelType).pool;
    expect(modifiers.length).toBeGreaterThan(50);
    expect(modifiers.filter(({ affixName, wordings }) => affixName === '' || wordings.length === 0)).toEqual([]);
  });

  it('find or name each triple at the limit (E06-REQ-01, E06-REQ-02, INV-24)', () => {
    const { triples, searches } = caseOf(jewelType);
    for (const [search, limit] of [[searches.jackpot, JACKPOT_LIMIT_DIVINE], [searches.good, THRESHOLD]] as const) {
      const { found, leftOut } = readyOf(search);
      const worth = triples.filter(({ priceDivine }) => priceDivine !== undefined && priceDivine >= limit);
      expect(new Set([...found, ...leftOut].map(({ entryKey }) => entryKey))).toEqual(new Set(worth.map(({ entryKey }) => entryKey)));
      expect(found.length).toBeGreaterThan(0);
    }
    // With these prices each jackpot fits. A smaller share would be a defect of the builder.
    expect(readyOf(searches.jackpot).leftOut).toEqual([]);
  });

  it('mark each triple that they claim, and no jewel of another type (E06-REQ-03)', () => {
    const { pool, searches } = caseOf(jewelType);
    const kinds = legalKinds(pool);
    const at = new Map(pool.modifiers.map(({ statId }, index) => [statId, index]));
    const others = JEWEL_TYPES.filter((other) => other !== jewelType);
    for (const search of [readyOf(searches.jackpot), readyOf(searches.good)]) {
      const tests = groupTests(search.text);
      for (const { statIds } of search.found) {
        expect(isMarkedBy(tests, itemOf(pool, statIds, jewelType, 0))).toBe(true);
        expect(isMarkedBy(tests, itemOf(pool, statIds, jewelType, -1))).toBe(true);
        const fourth = pool.modifiers.find((_, index) => kinds.canHold([...statIds.map((statId) => at.get(statId) ?? -1), index]));
        expect(isMarkedBy(tests, itemOf(pool, [...statIds, fourth?.statId ?? ''], jewelType, 0))).toBe(true);
        expect(others.filter((other) => isMarkedBy(tests, itemOf(pool, statIds, other, 0)))).toEqual([]);
      }
    }
  });

  it('keep the form, the limits and the share (AD-53)', () => {
    const { jackpot, good } = caseOf(jewelType).searches;
    for (const { text, markedKinds, worthKinds } of [readyOf(jackpot), readyOf(good)]) {
      expect(text).toMatch(new RegExp(String.raw`^${jewelType.toLowerCase()}(?: "[a-z \\^$|.+]+"){1,10}$`));
      expect(text.length).toBeLessThanOrEqual(250);
      const pieces = text.matchAll(/"([^"]+)"/g).flatMap(([, group = '']) => group.split('|')).toArray();
      expect(pieces.filter((piece) => !/^(?:\^\\d\.\+)?(?=[a-z]{5}|[a-z]+ )[a-z][a-z ]{2,}[a-z]\$?$/.test(piece))).toEqual([]);
      expect(worthKinds).toBeGreaterThan(0);
      expect(worthKinds).toBeLessThanOrEqual(markedKinds);
    }
    expect(readyOf(good).worthKinds / readyOf(good).markedKinds).toBeGreaterThanOrEqual(GOOD_SEARCH_SHARE);
  });

  // Loose floors: the builder gives about 1.5 times these figures. A text with one group, or with the worst of its tries, is far below.
  it('mark few wrong kinds and hold much of the worth', () => {
    const { jackpot, good } = caseOf(jewelType).searches;
    expect(readyOf(jackpot).worthKinds / readyOf(jackpot).markedKinds).toBeGreaterThan(0.03);
    const { found, leftOut } = readyOf(good);
    expect(sum(found) / (sum(found) + sum(leftOut))).toBeGreaterThan(0.6);
  });

  it('give the same text again, also for another order of the triples', () => {
    const { pool, triples, searches } = caseOf(jewelType);
    expect(stashSearches(pool, triples.toReversed(), THRESHOLD)).toEqual(searches);
  }, 60_000);
});

// No exact count: a new Weights File changes it, and no deploy may fail for that.
it.each(JEWEL_TYPES)('counts kinds of %s, and none holds a forbidden pair (GM-15, GM-16)', (jewelType) => {
  const { modifiers, excludedPairs } = caseOf(jewelType).pool;
  const at = new Map(modifiers.map(({ statId }, index) => [statId, index]));
  const keyOf = (left: number, right: number): number => Math.min(left, right) * modifiers.length + Math.max(left, right);
  const excluded = new Set(excludedPairs.map(([left, right]) => keyOf(at.get(left) ?? -1, at.get(right) ?? -1)));
  let count = 0;
  let forbidden = 0;
  legalKinds(caseOf(jewelType).pool).forEach((p1, p2, s1, s2) => {
    count++;
    forbidden += [keyOf(p1, p2), keyOf(s1, s2), keyOf(p1, s1), keyOf(p1, s2), keyOf(p2, s1), keyOf(p2, s2)].some((key) => excluded.has(key)) ? 1 : 0;
  });
  expect(excluded.size).toBeGreaterThan(0);
  expect(count).toBeGreaterThan(50_000);
  expect(forbidden).toBe(0);
});

it('can find a triple with the modifier that the Weights File does not list (A-4, GM-70)', () => {
  const { pool, triples } = caseOf('Sapphire');
  expect(pool.modifiers.map(({ statId }) => statId)).toContain(BARRIERS);
  const held = triples.find(({ statIds }) => statIds.includes(BARRIERS));
  const { jackpot } = stashSearches(pool, held === undefined ? [] : [{ ...held, priceDivine: JACKPOT_LIMIT_DIVINE }], THRESHOLD);
  expect(readyOf(jackpot).found.map(({ entryKey }) => entryKey)).toEqual([held?.entryKey]);
});

/** What a search may never say, whatever the sync published. Empty when all holds. */
function faultsOf(pool: JewelPool, triples: readonly StashSearchTriple[], search: StashSearch, limit: number): string[] {
  const prices = triples.flatMap(({ priceDivine }) => priceDivine ?? []);
  const worth = triples.filter(({ priceDivine }) => priceDivine !== undefined && priceDivine >= limit);
  if (worth.length === 0) {
    const expected = prices.length === 0 ? 'no-price' : 'none-at-limit';
    return search.state === expected ? [] : [`${search.state} in place of ${expected}`];
  }
  if (search.state === 'no-price' || search.state === 'none-at-limit') {
    return [`${search.state} with ${String(worth.length)} triples at the limit`];
  }
  const found = search.state === 'ready' ? search.found : [];
  const named = new Set([...found, ...search.leftOut].map(({ entryKey }) => entryKey));
  const tests = search.state === 'ready' ? groupTests(search.text) : [];
  return [
    ...worth.filter(({ entryKey }) => !named.has(entryKey)).map(({ entryKey }) => `${entryKey} is not named`),
    ...(named.size === worth.length ? [] : ['a triple below the limit is named']),
    ...found.filter(({ statIds }) => !isMarkedBy(tests, itemOf(pool, statIds, pool.jewelType, 0))).map(({ entryKey }) => `${entryKey} is not marked`),
    ...(search.state === 'ready' && (search.text.length > 250 || tests.length > 11) ? ['the text is over a limit'] : []),
  ];
}

// No count and no state is fixed here: a sync tick or a league reset changes each of them.
describe.each(JEWEL_TYPES)('with the published prices, the searches of %s', (jewelType) => {
  it.each([
    ['as published', (triple: StashSearchTriple) => triple],
    ['before the first price', ({ entryKey, statIds }: StashSearchTriple) => ({ entryKey, statIds })],
    ['with low prices only', (triple: StashSearchTriple) => ({ ...triple, priceDivine: Math.min(triple.priceDivine ?? 0.5, 0.5) })],
  ])('say only what the prices support, %s', (_, change) => {
    const { pool, live } = caseOf(jewelType);
    const triples = live.map((triple) => change(triple));
    const { jackpot, good } = stashSearches(pool, triples, THRESHOLD);
    expect(faultsOf(pool, triples, jackpot, JACKPOT_LIMIT_DIVINE)).toEqual([]);
    expect(faultsOf(pool, triples, good, THRESHOLD)).toEqual([]);
    const { worthKinds, markedKinds } = good.state === 'ready' ? good : { worthKinds: 1, markedKinds: 1 };
    expect(worthKinds / markedKinds).toBeGreaterThanOrEqual(GOOD_SEARCH_SHARE);
  }, 60_000);
});
