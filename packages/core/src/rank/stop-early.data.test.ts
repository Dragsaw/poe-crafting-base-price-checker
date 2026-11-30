import { parseEnvelope, RecipesFileSchema, SUPPORTED_SCHEMA_VERSION, TRACKED_SCHEMA_VERSION, TrackedFileSchema, WEIGHTS_SCHEMA_VERSION, WeightsFileSchema } from '@poe/contracts';
import type { CraftedRankedRow, TrackedEntry } from '@poe/contracts';
import { canonicalKey } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import type { CraftingItemLevel } from '../crafting-item-level.ts';
import { rank } from '../rank.ts';
import { INVESTIGATION_PRICES } from './stop-early.fixture.ts';
import { craftedRows, LEAGUE, NOW, priced, published, rateOf } from './test-support.ts';

/** One committed `data/` file, unparsed (pnpm test:data). */
async function committed(name: string): Promise<unknown> {
  const here = (import.meta as { readonly dirname: string }).dirname;
  return ((await import(/* @vite-ignore */ `${here}/../../../../data/${name}`)) as { default: unknown }).default;
}

function parsed<S extends Parameters<typeof parseEnvelope>[0]>(name: string, schema: S, raw: unknown, expected: string) {
  const result = parseEnvelope(schema, raw, expected);
  if (!result.ok) {
    throw new Error(`the committed ${name} was refused: ${result.reason}`);
  }
  return result.value;
}

const [trackedRaw, weightsRaw, recipesRaw] = await Promise.all(['tracked.json', 'weights.json', 'recipes.json'].map((name) => committed(name)));
const tracked = parsed('tracked.json', TrackedFileSchema, trackedRaw, TRACKED_SCHEMA_VERSION);
const weights = parsed('weights.json', WeightsFileSchema, weightsRaw, WEIGHTS_SCHEMA_VERSION);
const recipes = parsed('recipes.json', RecipesFileSchema, recipesRaw, SUPPORTED_SCHEMA_VERSION);

// The investigation's rates (dataset asOf 2026-11-30T07:00Z), frozen with its prices.
const TRANSMUTE = 0.0182;
const AUGMENT = 0.228;
const byKey = new Map<string, TrackedEntry>(tracked.entries.map((entry) => [canonicalKey(entry), entry]));
const dataset = Object.entries(INVESTIGATION_PRICES).flatMap(([key, price]) => {
  const entry = byKey.get(key);
  if (entry === undefined) {
    throw new Error(`the frozen summand ${key} is no longer in data/tracked.json`);
  }
  return [published(entry, priced(price, LEAGUE))];
});

function perfectRow(className: string, craftingItemLevel: CraftingItemLevel): CraftedRankedRow | undefined {
  const ranking = rank({
    tracked: tracked.entries,
    dataset,
    activeLeague: LEAGUE,
    threshold: 0.25,
    now: NOW,
    weights,
    recipes: recipes.recipes,
    currencyRates: [rateOf('perfect-orb-of-transmutation', TRANSMUTE), rateOf('perfect-orb-of-augmentation', AUGMENT)],
    craftingItemLevel,
  });
  return craftedRows(ranking.ordering).find((row) => row.className === className && row.recipeId === 'perfect');
}

// `drawTotal` is T_P + T_S of the investigation. `useful` sums by hand, from weights.json, the distinct tiers the
// summands contain on each slot whose partner survives exclusion: prefix tiers, then suffix tiers.
describe.each([
  { className: 'Talismans', level: 82, drawTotal: 2190 + 9950, useful: 250 + 50 + 200 + 100 + 200 + 500 + (125 + 100 + 125 + 100), gross: 0.1359, before: -0.1103, after: 0.0848 },
  { className: 'Sceptres', level: 79, drawTotal: 2100 + 9650, useful: 200 + 100 + 100 + 100 + (125 + 100 + 125), gross: 0.209, before: -0.0372, after: 0.1743 },
  { className: 'Wands', level: 79, drawTotal: 3300 + 9050, useful: 100 + 500 + 100 + 100 + 200 + 500 + 500 + 100 + 100 + 100 + (250 + 250 + 250 + 500 + 250 + 50 + 125 + 250 + 125 + 1000), gross: 0.124, before: -0.1222, after: 0.007 },
] as const)('the stop-early EV of $className perfect at L$level (crafted-ev-2026-11-30, F1)', ({ className, level, drawTotal, useful, gross, before, after }) => {
  it('charges the transmute, and the augment on a useful first draw only', () => {
    const row = perfectRow(className, level);
    expect(row?.grossPayout).toBeCloseTo(gross, 4);
    expect(row?.craftCost).toBeCloseTo(TRANSMUTE + (useful / drawTotal) * AUGMENT, 12);
    expect((row?.grossPayout ?? NaN) - TRANSMUTE - AUGMENT).toBeCloseTo(before, 4);
    expect(row?.ev).toBeCloseTo(after, 4);
  });
});
