import { expect, it } from 'vitest';

import { ITEM_RESOLVE_CAUSE, ITEM_TEXT_CAUSE } from './parse-cause.ts';

it("maps every parser failure to AD-40's cause 2 (E02-REQ-19)", () => {
  expect(ITEM_TEXT_CAUSE).toEqual({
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
  });
});

it('maps every resolve failure to *Item Text not parsed*, never vendor (INV-15)', () => {
  expect(ITEM_RESOLVE_CAUSE).toEqual({
    'class-ambiguous': 'item-text-not-parsed',
    'class-unmatched': 'item-text-not-parsed',
    'stat-ambiguous': 'item-text-not-parsed',
    'stat-unknown': 'item-text-not-parsed',
  });
});
