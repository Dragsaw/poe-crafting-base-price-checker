import { z } from 'zod';

import { CurrencyIdSchema } from './currency-rate.ts';

const CurrencyLineSchema = z.strictObject({
  currencyId: CurrencyIdSchema,
  quantity: z
    .number()
    .positive()
    .describe('How many units of the currency one craft spends. Always positive.'),
});

/** One Craft Recipe (AD-3, AD-20). `id` uniqueness is a file-level rule on `RecipesFileSchema`. */
export const CraftRecipeSchema = z.strictObject({
  id: z.string().min(1).describe('The recipe id. Unique within `recipes.json`.'),
  currencies: z
    .array(CurrencyLineSchema)
    .min(1, 'a recipe spends at least one currency; an empty list would cost nothing (AD-20)')
    .superRefine((lines, context) => {
      const firstIndexById = new Map<string, number>();
      for (const [index, line] of lines.entries()) {
        const first = firstIndexById.get(line.currencyId);
        if (first === undefined) {
          firstIndexById.set(line.currencyId, index);
          continue;
        }
        context.addIssue({
          code: 'custom',
          path: [index],
          message: `currency id ${line.currencyId} repeats currencies.${String(first)}; an id may appear once in one recipe`,
        });
      }
    })
    .describe('What one craft spends. `core` costs each line at the current rate (AD-20). The first line is the transmute every attempt pays; the rest is the augment (AD-17).'),
  modifierLevelMin: z
    .int()
    .min(0)
    .describe('The modifier-level floor the recipe rolls from. Required; `0` means no floor.'),
});

export type CraftRecipe = z.infer<typeof CraftRecipeSchema>;

/** The currency-id prefixes that count as grades. */
export const RECIPE_GRADES = ['greater', 'perfect'] as const;

export type RecipeGrade = (typeof RECIPE_GRADES)[number];

/** The word a recipe with no grade prefix reads (UX memlog 233). */
export const REGULAR_RECIPE_WORD = 'regular';

export type RecipeWord = RecipeGrade | typeof REGULAR_RECIPE_WORD;

function gradeOf(currencyId: string): RecipeGrade | undefined {
  return RECIPE_GRADES.find((grade) => currencyId.startsWith(`${grade}-`));
}

/** The recipe word; `undefined` for a mixed recipe, which the schema rejects. */
export function recipeWord(recipe: Pick<CraftRecipe, 'currencies'>): RecipeWord | undefined {
  const grades = new Set(recipe.currencies.map((line) => gradeOf(line.currencyId)));
  if (grades.size > 1) {
    return undefined;
  }
  const [grade] = grades;
  return grade ?? REGULAR_RECIPE_WORD;
}
