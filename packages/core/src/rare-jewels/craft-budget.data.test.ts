import type { ModifierWeight } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { isExcludedBy, poolOf } from '../probability.ts';
import { priced } from '../rank/test-support.ts';
import { craftBoard } from './craft/craft-board.ts';
import { craftChances } from './craft/craft-chances.ts';
import { committed, committedPool, inventedTriples, JEWEL_TYPES } from './stash-search/stash-test-support.ts';
import { inputOf } from './test-support.ts';

/** The budget of AD-54 for the three types together, with a price for each triple. */
const BUDGET_MS = 1000;
const MAX_SAMPLES = 3;
/** The budget of AD-54 for a step on the page, where each change of a filter makes the list again. */
const BOARD_BUDGET_MS = 50;
const MAX_BOARD_SAMPLES = 20;
// `core` has no Node types, and `import.meta.env` carries no unprefixed variable (AGENT-WORKFLOW.md).
type WithProcess = { readonly process?: { readonly env: Readonly<Record<string, string | undefined>> } };
const isTimed = (globalThis as WithProcess).process?.env['RANK_BUDGET_TIMING'] !== 'off';

const data = await committed();

it.skipIf(!isTimed)('calculates the chances of the three types under the budget (E07-REQ-05)', async ({ annotate }) => {
  const cases = JEWEL_TYPES.map((jewelType) => ({ pool: committedPool(data, jewelType), triples: inventedTriples(data, jewelType) }));
  const samples: number[] = [];
  // Load only adds time, so one sample under the limit proves the cost.
  while (samples.length === 0 || (samples.length < MAX_SAMPLES && Math.min(...samples) >= BUDGET_MS)) {
    const started = Date.now();
    for (const { pool, triples } of cases) {
      craftChances(pool, triples, 1);
    }
    samples.push(Date.now() - started);
  }
  const described = `samples ms: ${samples.join(', ')}`;
  await annotate(described);
  expect(Math.min(...samples), described).toBeLessThan(BUDGET_MS);
}, 60_000);

it.skipIf(!isTimed)('makes the list of the three types under the budget of the page (OKR-3)', async ({ annotate }) => {
  const byType = JEWEL_TYPES.map((jewelType) => ({ jewelType, triples: inventedTriples(data, jewelType) }));
  const chances = byType.map(({ jewelType, triples }) => craftChances(committedPool(data, jewelType), triples, 1));
  const dataset = byType.flatMap(({ triples }) => triples.map(({ entryKey, priceDivine = 0 }) => ({ entryKey, price: priced(priceDivine) })));
  const input = inputOf(data.input.tracked.entries, dataset, { threshold: 1 });
  expect(craftBoard(input, chances).ranked.pairs.length).toBeGreaterThan(1000);
  const samples: number[] = [];
  while (samples.length === 0 || (samples.length < MAX_BOARD_SAMPLES && Math.min(...samples) >= BOARD_BUDGET_MS)) {
    const started = Date.now();
    craftBoard(input, chances);
    samples.push(Date.now() - started);
  }
  const described = `samples ms: ${samples.join(', ')}`;
  await annotate(described);
  expect(Math.min(...samples), described).toBeLessThan(BOARD_BUDGET_MS);
}, 60_000);

it.each(JEWEL_TYPES)('gives %s a row for each modifier and for each pair that is not excluded (E07-REQ-02)', (jewelType) => {
  const pool = committedPool(data, jewelType);
  const slotOf = new Map(pool.modifiers.map(({ statId, slot }) => [statId, slot]));
  const prefixCount = pool.modifiers.filter(({ slot }) => slot === 'prefix').length;
  const excluded = pool.excludedPairs.filter(([a, b]) => slotOf.get(a) !== slotOf.get(b)).length;
  const { singles, pairs } = craftChances(pool, [], 1);
  expect(singles).toHaveLength(pool.modifiers.length);
  expect(pairs).toHaveLength(prefixCount * (pool.modifiers.length - prefixCount) - excluded);
  expect(pairs.length).toBeGreaterThan(0);
});

/** The pairs of tiers where only one of the two orders is barred (GM-16). */
function oneWayBlocks(tiers: readonly ModifierWeight[]): string[] {
  return tiers.flatMap((left, at) =>
    tiers
      .slice(at + 1)
      .filter((right) => isExcludedBy(left, right) !== isExcludedBy(right, left))
      .map((right) => `${left.sourceModifierId} and ${right.sourceModifierId}`),
  );
}

const tier = (id: string, addsTags: readonly string[], blockedByTags: readonly string[]): ModifierWeight => ({
  sourceModifierId: id,
  modGroup: id,
  addsTags: [...addsTags],
  blockedByTags: [...blockedByTags],
  itemLevelMin: 1,
  weight: 1,
  weightSource: 'absent',
  lines: [],
});

describe('a block in one order only', () => {
  // The pool lists only the pairs that are barred in both orders, so the sum of AD-54 would allow such a block.
  it.each(JEWEL_TYPES)('exists for no modifier of %s (E07-REQ-02, GM-16)', (jewelType) => {
    const lookup = poolOf(data.sources.weights, 'jewel', jewelType);
    const tiers = lookup.ok ? [...lookup.pools.prefix.entries, ...lookup.pools.suffix.entries] : [];
    expect(tiers.length).toBeGreaterThan(50);
    expect(oneWayBlocks(tiers)).toEqual([]);
  });

  it('does not pass this check', () => {
    expect(oneWayBlocks([tier('a', ['no_fire'], []), tier('b', [], ['no_fire'])])).toEqual(['a and b']);
    expect(oneWayBlocks([tier('a', ['no_fire'], ['no_cold']), tier('b', ['no_cold'], ['no_fire'])])).toEqual([]);
  });
});
