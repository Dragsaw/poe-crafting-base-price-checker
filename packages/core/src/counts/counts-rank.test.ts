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

import { rank } from '../rank.ts';
import { counts } from './counts.ts';

const THRESHOLD = 0.25;
const LEVEL = 82;
const NOW = '2026-09-26T12:00:00Z';

it('rank and counts agree on the frozen data (AD-39, INV-13)', async () => {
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
  const activeLeague = dataset.value.league;
  const ranking = rank({
    tracked: tracked.value.entries,
    dataset: dataset.value.entries,
    activeLeague,
    threshold: THRESHOLD,
    now: NOW,
    craftingItemLevel: LEVEL,
    weights: weights.value,
    recipes: recipes.value.recipes,
    currencyRates: dataset.value.currencyRates,
  });
  const entries = new Map(tracked.value.entries.map((entry) => [canonicalKey(entry), entry]));
  const published = new Map(dataset.value.entries.map((entry) => [entry.entryKey, entry]));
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
