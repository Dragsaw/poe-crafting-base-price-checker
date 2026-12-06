import { formatSettingsLine, parseEnvelope, parseSettingsLine, RecipesFileSchema, SUPPORTED_SCHEMA_VERSION } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

const here = (import.meta as { readonly dirname: string }).dirname;
const raw = ((await import(/* @vite-ignore */ `${here}/../../../../data/recipes.json`)) as { default: unknown }).default;
const recipes = parseEnvelope(RecipesFileSchema, raw, SUPPORTED_SCHEMA_VERSION);

/** A hand-edited recipe id the Settings Line cannot carry would make the filter download throw (AD-37). */
describe('the live recipes.json and the Settings Line', () => {
  it('holds only recipe ids that round-trip through the line', () => {
    if (!recipes.ok) {
      throw new Error(`data/recipes.json was refused: ${recipes.reason}`);
    }
    for (const { id } of recipes.value.recipes) {
      const settings = { threshold: 0.25, recipeId: id, craftingItemLevel: 82 } as const;
      expect(parseSettingsLine(formatSettingsLine(settings)), id).toEqual({ ok: true, settings });
    }
  });
});
