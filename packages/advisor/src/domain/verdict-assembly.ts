import type { ItemClass, SettingsLine } from '@poe/contracts';
import { areStatFiltersSatisfied, poolOf } from '@poe/core';
import type { RolledLine } from '@poe/core';

import { augmentOutcomeOf } from './augment/augment-index.ts';
import { type ResolvedItem, type ResolvedModifier, resolveClass, resolveStats } from './item-resolve.ts';
import { type ParsedItem, parseItemText } from './item-text.ts';
import type { LocalData } from './local-data.ts';
import { matchTier } from './augment/matched-tier.ts';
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

interface ReadLines {
  readonly modifiers: readonly ResolvedModifier[];
  readonly rolled: readonly RolledLine[];
}

/** The resolved modifiers and rolled lines, or `undefined` for a class with no crafted tracked entry: a vendor held past step 5 (INV-15). */
function readLines(item: ParsedItem, itemClass: ItemClass, indices: AdvisorIndices): Step<ReadLines | undefined> {
  const crafted = indices.crafted.get(classKey(itemClass)) ?? [];
  if (crafted.length === 0) {
    return { value: undefined };
  }
  const resolved = resolveStats(item, itemClass, { stats: indices.stats, tracked: crafted.map(({ entry }) => entry) });
  if (!resolved.ok) {
    return { cause: ITEM_RESOLVE_CAUSE[resolved.reason] };
  }
  const lines = rolledLinesOf(resolved.item);
  return 'cause' in lines ? lines : { value: { modifiers: resolved.item.modifiers, rolled: lines.value } };
}

/** Step 2's resolve, then step 4: no `priced` observation in `config.json`'s league (AD-40). */
function readLinesInLeague(item: ParsedItem, itemClass: ItemClass, indices: AdvisorIndices): Step<ReadLines | undefined> {
  const lines = readLines(item, itemClass, indices);
  return 'cause' in lines || indices.hasReferenceLeaguePrice ? lines : { cause: 'other-league' };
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

/** INV-12: sell iff a crafted entry of the item's class counts and its stat filters hold on the rolled lines; OQ-45 guards the vendor. */
function sellOrVendor(candidates: readonly SellCandidate[], lines: readonly RolledLine[]): TapOutcome {
  const satisfied = candidates.filter(({ filters }) => areStatFiltersSatisfied(filters, lines));
  if (satisfied.some(({ counting }) => counting.counts)) {
    return 'sell';
  }
  return satisfied.some(({ counting }) => !counting.counts && counting.reason === 'other-league') ? 'other-league' : 'vendor';
}

interface OneModifier {
  readonly localData: LocalData<AdvisorIndices>;
  readonly settings: SettingsLine;
  readonly itemClass: ItemClass;
  readonly itemLevel: number;
  readonly modifier: ResolvedModifier;
}

/** AD-40's step 6 for a tracked class, then INV-11: augment iff the Matched Tier is a useful transmute. */
function augmentOrVendor({ localData, settings, itemClass, itemLevel, modifier }: OneModifier): TapOutcome {
  if (localData.indices.unrankable.has(classKey(itemClass))) {
    return 'unrankable-class';
  }
  const { weights } = localData.set;
  if (weights === undefined) {
    return 'no-weights-file';
  }
  const lookup = poolOf(weights, itemClass.categoryId, itemClass.className);
  if (!lookup.ok) {
    return 'unrankable-class';
  }
  const { pools } = lookup;
  const match = matchTier(pools[modifier.slot], modifier);
  if (match.kind !== 'matched') {
    return match.kind;
  }
  const query = { itemClass, pools, slot: modifier.slot, matched: match.tier, index: match.index, itemLevel };
  return augmentOutcomeOf(localData, settings, query);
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
  const lines = readLinesInLeague(item.value, itemClass, indices);
  if ('cause' in lines) {
    return lines.cause;
  }
  const line = readSettings(settings, indices.recipeIds);
  if ('cause' in line) {
    return line.cause;
  }
  if (lines.value === undefined) {
    return 'vendor';
  }
  const [only, ...more] = lines.value.modifiers;
  if (only !== undefined && more.length === 0) {
    return augmentOrVendor({ localData, settings: line.value, itemClass, itemLevel: item.value.itemLevel, modifier: only });
  }
  const candidates = sellIndexOf(localData, line.value).get(classKey(itemClass)) ?? [];
  return sellOrVendor(candidates, lines.value.rolled);
}
