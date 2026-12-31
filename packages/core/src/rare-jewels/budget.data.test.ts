import type { RareJewelArchetype, RareJewelTrackedEntry, RareJewelType } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { line, pools, tier, weightsOf } from '../cross-file/test-support.ts';
import { priced } from '../rank/test-support.ts';
// eslint-disable-next-line unicorn/name-replacements -- AD-49 fixes this name.
import { inferFourModJackpots } from './jackpots.ts';
import { rankRareJewels } from './leaderboard.ts';
import type { RareJewelInput } from './priced-triples.ts';
// eslint-disable-next-line unicorn/name-replacements -- AD-49 fixes this name.
import { summariseModSynergy } from './synergy.ts';
import { inputOf, publishedAs } from './test-support.ts';

// The gate of AD-49, not its 100 ms: that figure is checked by hand (`rank/budget.data.test.ts` has the reason).
const BUDGET_MS = 250;
const SAMPLES = 5;
// Load only adds time, so more passes come closer to the real cost. Code that is really over the limit fails each of them.
const MAX_SAMPLES = 40;
// `core` has no Node types, and `import.meta.env` carries no unprefixed variable (AGENT-WORKFLOW.md).
type WithProcess = { readonly process?: { readonly env: Readonly<Record<string, string | undefined>> } };
const isTimed = (globalThis as WithProcess).process?.env['RANK_BUDGET_TIMING'] !== 'off';

const JEWEL_TYPES: readonly RareJewelType[] = ['Ruby', 'Emerald', 'Sapphire'];
/** Each group of 5 prefixes and 5 suffixes gives 100 triples and 100 sets, near the ratio of the approved list. */
const GROUPS_PER_TYPE = 12;
const STATS_PER_SLOT = 5;

const statIdsOf = (first: number): string[] => Array.from({ length: STATS_PER_SLOT }, (_, index) => `explicit.stat_${String(first + index)}`);
const GROUPS = Array.from({ length: GROUPS_PER_TYPE }, (_, group) => ({
  prefixes: statIdsOf(1_000_000_000 + group * STATS_PER_SLOT),
  suffixes: statIdsOf(2_000_000_000 + group * STATS_PER_SLOT),
}));
const PREFIXES = GROUPS.flatMap(({ prefixes }) => prefixes);
const SUFFIXES = GROUPS.flatMap(({ suffixes }) => suffixes);

const pairsOf = (statIds: readonly string[]): (readonly [string, string])[] =>
  statIds.flatMap((left, index) => statIds.slice(index + 1).map((right) => [left, right] as const));

function entriesOf(jewelType: RareJewelType): RareJewelTrackedEntry[] {
  const entryOf = (split: RareJewelTrackedEntry['split'], statIds: RareJewelTrackedEntry['statIds']): RareJewelTrackedEntry => ({
    kind: 'rare-jewel-3mod',
    jewelType,
    split,
    statIds,
    archetypeTags: [jewelType],
    status: 'active',
  });
  return GROUPS.flatMap(({ prefixes, suffixes }) => [
    ...pairsOf(prefixes).flatMap(([p1, p2]) => suffixes.map((suffix) => entryOf('2P+1S', [p1, p2, suffix]))),
    ...pairsOf(suffixes).flatMap(([s1, s2]) => prefixes.map((prefix) => entryOf('1P+2S', [prefix, s1, s2]))),
  ]);
}

const archetypes = JEWEL_TYPES.map((jewelType): RareJewelArchetype => ({
  id: jewelType,
  name: jewelType,
  jewelType,
  summary: '',
  prefixStatIds: PREFIXES,
  suffixStatIds: SUFFIXES,
}));
const entries = JEWEL_TYPES.flatMap((jewelType) => entriesOf(jewelType));
const dataset = entries.map((entry, index) => publishedAs(entry, priced(((index * 37) % 500) / 100 + 0.01)));

/** Lists every stat, so each pair of a set is judged. */
const tiersOf = (statIds: readonly string[]) => statIds.map((statId) => tier([line(statId, [1, 2])]));
const weights = weightsOf({ jewel: Object.fromEntries(JEWEL_TYPES.map((jewelType) => [jewelType, pools(tiersOf(PREFIXES), tiersOf(SUFFIXES))])) });

const base = inputOf(entries, dataset);
const input: RareJewelInput = { ...base, tracked: { ...base.tracked, archetypes }, weights };

describe('the three rare-jewels derivations over 3,600 active triples (AD-49)', () => {
  it('prices 3,600 active triples', () => {
    const { rows, counts } = rankRareJewels(input);
    expect(counts).toEqual({ active: 3600, priced: 3600, notYetSearched: 0 });
    expect(rows).toHaveLength(3600);
  });

  it('gives an anchor for each modifier and pair, and a row for each of the 3,600 sets', () => {
    const { singles, pairs } = summariseModSynergy(input);
    expect([singles.length, pairs.length]).toEqual([360, 1620]);
    expect(inferFourModJackpots(input)).toHaveLength(3600);
  });

  it.skipIf(!isTimed)('derives all three under the budget', async ({ annotate }) => {
    const samples: number[] = [];
    while (samples.length < SAMPLES || (samples.length < MAX_SAMPLES && Math.min(...samples) >= BUDGET_MS)) {
      const started = Date.now();
      rankRareJewels(input);
      summariseModSynergy(input);
      inferFourModJackpots(input);
      samples.push(Date.now() - started);
    }
    const described = `samples ms: ${samples.join(', ')}`;
    await annotate(described);
    expect(Math.min(...samples), described).toBeLessThan(BUDGET_MS);
  }, 60_000);
});
