import { formatSettingsLine, parseEnvelope, parseSettingsLine, RecipesFileSchema, SETTINGS_LINE_ITEM_LEVELS, SUPPORTED_SCHEMA_VERSION } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { CRAFTING_ITEM_LEVELS } from '../crafting-item-level.ts';

const here = (import.meta as { readonly dirname: string }).dirname;
const raw = ((await import(/* @vite-ignore */ `${here}/../../../../test/fixtures/frozen-data/recipes.json`)) as { default: unknown }).default;
const recipes = parseEnvelope(RecipesFileSchema, raw, SUPPORTED_SCHEMA_VERSION);

describe('the Crafting Item Levels and the Settings Line (AD-37)', () => {
  it('offers exactly the levels the Settings Line can carry', () => {
    expect(CRAFTING_ITEM_LEVELS).toEqual(SETTINGS_LINE_ITEM_LEVELS);
  });

  it('round-trips every recipe id at every level', () => {
    if (!recipes.ok) {
      throw new Error(`the frozen recipes.json was refused: ${recipes.reason}`);
    }
    for (const { id } of recipes.value.recipes) {
      for (const craftingItemLevel of CRAFTING_ITEM_LEVELS) {
        const settings = { threshold: 0.25, recipeId: id, craftingItemLevel };
        expect(parseSettingsLine(formatSettingsLine(settings))).toEqual({ ok: true, settings });
      }
    }
  });
});
