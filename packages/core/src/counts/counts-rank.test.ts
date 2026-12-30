import {
  canonicalKey,
  DatasetFileSchema,
  parseEnvelope,
  RecipesFileSchema,
  TRACKED_SCHEMA_VERSION,
  TrackedFileSchema,
  WEIGHTS_SCHEMA_VERSION,
  WeightsFileSchema,
} from '@poe/contracts';
import { expect, it } from 'vitest';

import { CRAFTING_ITEM_LEVELS } from '../crafting-item-level.ts';
import { pickUpPurposes, type PickUpEntry } from '../pick-up/pick-up.ts';
import { rank } from '../rank.ts';
import { counts, structuralCounting } from './counts.ts';

const THRESHOLD = 0.25;
const LEVEL = 82;
const NOW = '2026-09-26T12:00:00Z';

async function loadFrozen() {
  // A non-literal specifier: the files sit outside this package's `rootDir`.
  const here = (import.meta as { readonly dirname: string }).dirname;
  const load = async (name: string): Promise<unknown> =>
    ((await import(/* @vite-ignore */ `${here}/../../../../test/fixtures/frozen-data/${name}`)) as { default: unknown }).default;
  const tracked = parseEnvelope(TrackedFileSchema, await load('tracked.json'), TRACKED_SCHEMA_VERSION);
  const weights = parseEnvelope(WeightsFileSchema, await load('weights.json'), WEIGHTS_SCHEMA_VERSION);
  const dataset = parseEnvelope(DatasetFileSchema, await load('dataset.json'));
  const recipes = parseEnvelope(RecipesFileSchema, await load('recipes.json'));
  if (!tracked.ok || !weights.ok || !dataset.ok || !recipes.ok) {
    throw new Error('a committed data file was refused');
  }
  return { tracked: tracked.value, weights: weights.value, dataset: dataset.value, recipes: recipes.value };
}

it('rank and counts agree on the frozen data (AD-39, INV-13)', async () => {
  const { tracked, weights, dataset, recipes } = await loadFrozen();
  const activeLeague = dataset.league;
  const ranking = rank({
    tracked: tracked.entries,
    dataset: dataset.entries,
    activeLeague,
    threshold: THRESHOLD,
    now: NOW,
    craftingItemLevel: LEVEL,
    weights,
    recipes: recipes.recipes,
    currencyRates: dataset.currencyRates,
  });
  const entries = new Map(tracked.entries.map((entry) => [canonicalKey(entry), entry]));
  const published = new Map(dataset.entries.map((entry) => [entry.entryKey, entry]));
  const reasonOf = (entryKey: string): string => {
    const entry = entries.get(entryKey);
    if (entry === undefined) {
      throw new Error(`no tracked entry ${entryKey}`);
    }
    const counting = counts(entry, published.get(entryKey), { activeLeague, threshold: THRESHOLD, craftingItemLevel: LEVEL });
    return counting.counts ? 'counts' : counting.reason;
  };

  const rawKeys = ranking.ordering.filter((row) => row.kind === 'raw').map((row) => row.entryKey);
  const belowKeys = ranking.belowThreshold.map((row) => row.entryKey);
  const summandKeys = ranking.ordering.flatMap((row) => (row.kind === 'crafted' ? row.summands.map((summand) => summand.entryKey) : []));

  expect(rawKeys.length).toBeGreaterThan(0);
  expect(belowKeys.length).toBeGreaterThan(0);
  expect(summandKeys.length).toBeGreaterThan(0);
  expect(rawKeys.map((key) => reasonOf(key))).toEqual(rawKeys.map(() => 'counts'));
  expect(belowKeys.map((key) => reasonOf(key))).toEqual(belowKeys.map(() => 'under-threshold'));
  expect(summandKeys.map((key) => reasonOf(key))).toEqual(summandKeys.map(() => 'counts'));
});

it('pickUpPurposes and structuralCounting agree on the frozen data (E02-REQ-14, INV-13)', async () => {
  const { tracked, weights, dataset, recipes } = await loadFrozen();
  const activeLeague = dataset.league;
  const recipeId = recipes.recipes[0]?.id;
  const rawEntries = new Map(
    tracked.entries.filter((entry) => entry.kind === 'raw').map((entry) => [canonicalKey(entry), entry]),
  );

  const emittedByLevel = new Map<number, number>();
  for (const craftingItemLevel of CRAFTING_ITEM_LEVELS) {
    const ranking = rank({
      tracked: tracked.entries,
      dataset: dataset.entries,
      activeLeague,
      threshold: THRESHOLD,
      now: NOW,
      craftingItemLevel,
      weights,
      recipes: recipes.recipes,
      currencyRates: dataset.currencyRates,
    });
    const rawPurposes = pickUpPurposes({ ranking, tracked: tracked.entries, recipeId, craftingItemLevel }).filter(
      (entry) => entry.rarity === 'normal' || entry.unidentifiedTierMin !== undefined,
    );
    emittedByLevel.set(craftingItemLevel, rawPurposes.length);
    const isStructurallyCounted = (purpose: PickUpEntry): boolean => {
      const entry = rawEntries.get(JSON.stringify(['raw', purpose.baseTypeId, purpose.itemLevelMin]));
      if (entry === undefined) {
        throw new Error(`no tracked raw entry for ${purpose.baseTypeId}@${String(purpose.itemLevelMin)}`);
      }
      return structuralCounting(entry, { craftingItemLevel }).counts;
    };
    expect(rawPurposes.map((purpose) => isStructurallyCounted(purpose))).toEqual(rawPurposes.map(() => true));
  }
  expect(emittedByLevel.get(79)).toBe(0);
  expect(emittedByLevel.get(82)).toBeGreaterThan(0);
});
