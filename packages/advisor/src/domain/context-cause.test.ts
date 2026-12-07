import { describe, expect, it } from 'vitest';

import { contextCauseOf } from './context-cause.ts';
import type { SettingsLineState } from './settings-line-state.ts';

const PRESENT: SettingsLineState = { kind: 'present', settings: { threshold: 1, recipeId: 'greater', craftingItemLevel: 82 } };

describe("AD-40's causes 3 and 5", () => {
  it.each([
    [{ kind: 'absent' }],
    [{ kind: 'unreadable' }],
    [PRESENT],
  ] satisfies [SettingsLineState][])('names *no Local Data* first, whatever the Settings Line (%o)', (settings) => {
    expect(contextCauseOf(false, settings)).toBe('no-local-data');
  });

  it.each([
    [{ kind: 'absent' }, 'no-settings-line'],
    [{ kind: 'unreadable' }, 'settings-line-unreadable'],
    [PRESENT, undefined],
  ] satisfies [SettingsLineState, string | undefined][])('names the Settings Line cause with Local Data present (%o)', (settings, cause) => {
    expect(contextCauseOf(true, settings)).toBe(cause);
  });
});
