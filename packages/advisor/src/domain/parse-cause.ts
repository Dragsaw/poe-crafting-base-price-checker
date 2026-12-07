import type { ItemResolveFailureReason } from './item-resolve.ts';
import type { ItemTextFailureReason } from './item-text.ts';
import type { NoVerdictCause } from './no-verdict-cause.ts';

/** AD-40's cause 2 for each parser failure; a magic item with no explicit-modifier header is *unidentified*. */
export const ITEM_TEXT_CAUSE: Readonly<Record<ItemTextFailureReason, NoVerdictCause>> = {
  empty: 'item-text-not-parsed',
  'malformed-header': 'item-text-not-parsed',
  'not-magic': 'not-magic',
  'unknown-section': 'item-text-not-parsed',
  'no-item-level': 'item-text-not-parsed',
  'unknown-modifier-header': 'item-text-not-parsed',
  'modifier-without-lines': 'item-text-not-parsed',
  'duplicate-slot': 'item-text-not-parsed',
  'no-modifier-header': 'unidentified',
  'unidentified-with-modifiers': 'item-text-not-parsed',
  'name-mismatch': 'item-text-not-parsed',
  'modifiers-in-trailing-section': 'item-text-not-parsed',
};

/** A class or stat the resolver cannot pin down is a misread text, never an untracked class (INV-15, R-17). */
export const ITEM_RESOLVE_CAUSE: Readonly<Record<ItemResolveFailureReason, NoVerdictCause>> = {
  'class-ambiguous': 'item-text-not-parsed',
  'class-unmatched': 'item-text-not-parsed',
  'stat-ambiguous': 'item-text-not-parsed',
  'stat-unknown': 'item-text-not-parsed',
};
