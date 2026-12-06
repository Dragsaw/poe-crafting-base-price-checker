import { formatSettingsLine } from '@poe/contracts';
import { expect, it } from 'vitest';

import { settingsLineStateOf } from './settings-line-state.ts';

const SETTINGS = { threshold: 2, recipeId: 'perfect', craftingItemLevel: 79 } as const;

it.each([
  ['no file', undefined, { kind: 'absent' }],
  ['an empty file', '', { kind: 'absent' }],
  ['a first line that is a Show', 'Show', { kind: 'absent' }],
  ['a v2 line', '# crafting-bases-settings v2 threshold=1 recipe=greater ilvl=82', { kind: 'unreadable' }],
  ['a v1 line with a bad threshold', '# crafting-bases-settings v1 threshold=-1 recipe=greater ilvl=82', { kind: 'unreadable' }],
  ['a v1 line missing a key', '# crafting-bases-settings v1 threshold=1 recipe=greater', { kind: 'unreadable' }],
  ['a line the codec formatted', formatSettingsLine(SETTINGS), { kind: 'present', settings: SETTINGS }],
])('reads %s (E02-REQ-17)', (_label, line, expected) => {
  expect(settingsLineStateOf(line)).toEqual(expected);
});
