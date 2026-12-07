import type { ItemClass, SettingsLine } from '@poe/contracts';
import { areStatFiltersSatisfied } from '@poe/core';
import type { RolledLine } from '@poe/core';

import { type ResolvedItem, resolveClass, resolveStats } from './item-resolve.ts';
import { type ParsedItem, parseItemText } from './item-text.ts';
import type { LocalData } from './local-data.ts';
import type { NoVerdictCause } from './no-verdict-cause.ts';
import { ITEM_RESOLVE_CAUSE, ITEM_TEXT_CAUSE } from './parse-cause.ts';
import { type AdvisorIndices, classKey, type SellCandidate, sellIndexOf } from './sell-index.ts';
import type { SettingsLineState } from './settings-line-state.ts';
import type { TapOutcome } from './verdict.ts';

export interface TapInputs {
  /** The copied Item Text; `undefined` when the clipboard never changed. */
  readonly text: string | undefined;
  readonly localData: LocalData<AdvisorIndices> | undefined;
  readonly settings: SettingsLineState;
}

type Step<T> = { readonly cause: NoVerdictCause } | { readonly value: T };

/** Steps 1 and 2: the Item Text itself. */
function readItem(text: string | undefined): Step<ParsedItem> {
  if (text === undefined) {
    return { cause: 'no-item-text' };
  }
  const parsed = parseItemText(text);
  if (!parsed.ok) {
    return { cause: ITEM_TEXT_CAUSE[parsed.reason] };
  }
  return parsed.item.identified ? { value: parsed.item } : { cause: 'unidentified' };
}

/** GM-18: one or two values; a valueless line reads as presence only, under a `{}` filter. */
function rolledLinesOf({ modifiers }: ResolvedItem): Step<RolledLine[]> {
  const lines: RolledLine[] = [];
  const resolved = modifiers.flatMap((modifier) => modifier.lines);
  for (const { values, statId } of resolved) {
    if (statId === undefined) {
      continue;
    }
    const [first = 0, second, ...more] = values.map((rolled) => rolled.value);
    if (more.length > 0) {
      return { cause: 'item-text-not-parsed' };
    }
    lines.push({ statId, values: second === undefined ? [first] : [first, second] });
  }
  return { value: lines };
}

/** The rolled lines, or `undefined` for a class with no crafted tracked entry: a vendor held for step 7 (INV-15). */
function readLines(item: ParsedItem, itemClass: ItemClass, indices: AdvisorIndices): Step<RolledLine[] | undefined> {
  const crafted = indices.crafted.get(classKey(itemClass)) ?? [];
  if (crafted.length === 0) {
    return { value: undefined };
  }
  const resolved = resolveStats(item, itemClass, { stats: indices.stats, tracked: crafted.map(({ entry }) => entry) });
  return resolved.ok ? rolledLinesOf(resolved.item) : { cause: ITEM_RESOLVE_CAUSE[resolved.reason] };
}

/** Step 5, a `recipe` id that `recipes.json` lacks included (AD-40). */
function readSettings(settings: SettingsLineState, recipeIds: ReadonlySet<string>): Step<SettingsLine> {
  switch (settings.kind) {
    case 'absent': {
      return { cause: 'no-settings-line' };
    }
    case 'unreadable': {
      return { cause: 'settings-line-unreadable' };
    }
    case 'present': {
      return recipeIds.has(settings.settings.recipeId) ? { value: settings.settings } : { cause: 'settings-line-unreadable' };
    }
  }
}

/** INV-12: sell iff a crafted entry of the item's class counts and its stat filters hold on the rolled lines. */
function sellOrVendor(candidates: readonly SellCandidate[], lines: readonly RolledLine[]): TapOutcome {
  const isSell = candidates.some(({ counting, filters }) => counting.counts && areStatFiltersSatisfied(filters, lines));
  return isSell ? 'sell' : 'vendor';
}

/** One tap's outcome, in AD-40's order. Pure, and never throws for an expected condition. */
export function decideTap({ text, localData, settings }: TapInputs): TapOutcome {
  const item = readItem(text);
  if ('cause' in item) {
    return item.cause;
  }
  if (localData === undefined) {
    return 'no-local-data';
  }
  const { indices } = localData;
  const itemClass = resolveClass(item.value, indices.classes);
  if ('ok' in itemClass) {
    return ITEM_RESOLVE_CAUSE[itemClass.reason];
  }
  const lines = readLines(item.value, itemClass, indices);
  if ('cause' in lines) {
    return lines.cause;
  }
  const line = readSettings(settings, indices.recipeIds);
  if ('cause' in line) {
    return line.cause;
  }
  if (item.value.modifiers.length === 1) {
    return 'one-modifier';
  }
  if (lines.value === undefined) {
    return 'vendor';
  }
  const candidates = sellIndexOf(localData, line.value).get(classKey(itemClass)) ?? [];
  return sellOrVendor(candidates, lines.value);
}
