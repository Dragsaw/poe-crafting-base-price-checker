import { z } from 'zod';

/** The prefix the Advisor recognises the line by (AD-37). */
export const SETTINGS_LINE_PREFIX = '# crafting-bases-settings ';

const VERSION = 'v1';

/** The Crafting Item Levels the line can carry; `core`'s `CRAFTING_ITEM_LEVELS` must equal it (FR-38). */
export const SETTINGS_LINE_ITEM_LEVELS = [79, 82] as const;

/** Plain decimal notation: no sign, exponent or thousands separator (AD-37). */
const DECIMAL = /^\d+(\.\d+)?$/;

/** The settings a saved Pick-up Filter was made with (AD-37, INV-13). */
export const SettingsLineSchema = z.strictObject({
  threshold: z
    .number()
    .nonnegative()
    .refine((value) => DECIMAL.test(String(value)), 'the threshold must print as a plain decimal')
    .describe('The Payout Threshold in divine (AD-20).'),
  recipeId: z
    .string()
    .regex(/^[^\s=]+$/, 'a recipe id with a space or `=` would break the line')
    .describe('A `CraftRecipe` id from `recipes.json`.'),
  craftingItemLevel: z.literal([...SETTINGS_LINE_ITEM_LEVELS]).describe('The Crafting Item Level (FR-38).'),
});

export type SettingsLine = z.infer<typeof SettingsLineSchema>;

const KEY_OF_FIELD = { threshold: 'threshold', recipeId: 'recipe', craftingItemLevel: 'ilvl' } as const satisfies Record<keyof SettingsLine, string>;

export type SettingsLineKey = (typeof KEY_OF_FIELD)[keyof SettingsLine];

const KEYS: readonly SettingsLineKey[] = Object.values(KEY_OF_FIELD);

/** `no-prefix` stays apart: AD-40 maps it to *no Settings Line* and the rest to *Settings Line unreadable*. */
export type SettingsLineFailure =
  | { readonly ok: false; readonly reason: 'no-prefix' | 'unknown-version' }
  | { readonly ok: false; readonly reason: 'missing-key' | 'malformed-key'; readonly key: SettingsLineKey };

export type SettingsLineParse = SettingsLineFailure | { readonly ok: true; readonly settings: SettingsLine };

/** The line for `settings`, with no line break. Throws on settings the schema refuses: a caller bug. */
export function formatSettingsLine(settings: SettingsLine): string {
  const valid = SettingsLineSchema.parse(settings);
  const values: Record<SettingsLineKey, string> = {
    threshold: String(valid.threshold),
    recipe: valid.recipeId,
    ilvl: String(valid.craftingItemLevel),
  };
  const tokens = KEYS.map((key) => key + '=' + values[key]);
  return [SETTINGS_LINE_PREFIX + VERSION, ...tokens].join(' ');
}

const isKey = (key: string): key is SettingsLineKey => (KEYS as readonly string[]).includes(key);

type TokenRead = { readonly ok: false; readonly reason: 'malformed-key'; readonly key: SettingsLineKey } | { readonly ok: true; readonly values: ReadonlyMap<SettingsLineKey, string> };

/** The known keys' raw values; a repeated known key is malformed. */
function readTokens(tokens: readonly string[]): TokenRead {
  const values = new Map<SettingsLineKey, string>();
  for (const token of tokens) {
    const separator = token.indexOf('=');
    const key = token.slice(0, Math.max(0, separator));
    if (!isKey(key)) {
      continue;
    }
    if (values.has(key)) {
      return { ok: false, reason: 'malformed-key', key };
    }
    values.set(key, token.slice(separator + 1));
  }
  return { ok: true, values };
}

/** Reads one line, less one trailing `\r` from a CRLF file; a failure is a value, never a throw. An unknown `v1` key is ignored. */
export function parseSettingsLine(rawLine: string): SettingsLineParse {
  const line = rawLine.replace(/\r$/, '');
  if (!line.startsWith(SETTINGS_LINE_PREFIX)) {
    return { ok: false, reason: 'no-prefix' };
  }
  const [version, ...tokens] = line.slice(SETTINGS_LINE_PREFIX.length).split(' ');
  if (version !== VERSION) {
    return { ok: false, reason: 'unknown-version' };
  }
  const read = readTokens(tokens);
  if (!read.ok) {
    return read;
  }
  const { values } = read;
  const missing = KEYS.find((key) => !values.has(key));
  if (missing !== undefined) {
    return { ok: false, reason: 'missing-key', key: missing };
  }
  const threshold = values.get('threshold') ?? '';
  const level = values.get('ilvl') ?? '';
  const result = SettingsLineSchema.safeParse({
    threshold: DECIMAL.test(threshold) ? Number(threshold) : NaN,
    recipeId: values.get('recipe'),
    craftingItemLevel: SETTINGS_LINE_ITEM_LEVELS.find((candidate) => String(candidate) === level),
  });
  if (!result.success) {
    const field = result.error.issues[0]?.path[0] as keyof SettingsLine;
    return { ok: false, reason: 'malformed-key', key: KEY_OF_FIELD[field] };
  }
  return { ok: true, settings: result.data };
}
