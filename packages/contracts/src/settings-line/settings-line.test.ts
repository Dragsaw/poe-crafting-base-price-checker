import { describe, expect, it } from 'vitest';

import { formatSettingsLine, parseSettingsLine, SETTINGS_LINE_ITEM_LEVELS, SETTINGS_LINE_PREFIX, type SettingsLine } from './settings-line';

const LINE = '# crafting-bases-settings v1 threshold=1.5 recipe=perfect ilvl=82';
const TAIL = 'threshold=1.5 recipe=perfect ilvl=82';

describe('formatSettingsLine', () => {
  it('writes the version 1 line for threshold 1.5, recipe perfect and level 82', () => {
    expect(formatSettingsLine({ threshold: 1.5, recipeId: 'perfect', craftingItemLevel: 82 })).toBe(LINE);
  });

  it('round-trips every threshold, level and recipe id', () => {
    for (const threshold of [0, 0.25, 1, 3]) {
      for (const craftingItemLevel of SETTINGS_LINE_ITEM_LEVELS) {
        for (const recipeId of ['greater', 'perfect']) {
          const settings: SettingsLine = { threshold, recipeId, craftingItemLevel };
          expect(parseSettingsLine(formatSettingsLine(settings))).toEqual({ ok: true, settings });
        }
      }
    }
  });

  it('throws on settings the line cannot carry', () => {
    for (const settings of [
      { threshold: -1, recipeId: 'perfect', craftingItemLevel: 82 },
      { threshold: 1e-7, recipeId: 'perfect', craftingItemLevel: 82 },
      { threshold: 1, recipeId: 'per fect', craftingItemLevel: 82 },
      { threshold: 1, recipeId: 'a=b', craftingItemLevel: 82 },
      { threshold: 1, recipeId: '', craftingItemLevel: 82 },
      { threshold: 1, recipeId: 'perfect', craftingItemLevel: 80 },
    ]) {
      expect(() => formatSettingsLine(settings as SettingsLine), JSON.stringify(settings)).toThrow();
    }
  });
});

describe('parseSettingsLine', () => {
  it('refuses a line without the prefix as `no-prefix`', () => {
    for (const line of ['crafting-bases-settings v1 threshold=1.5 recipe=perfect ilvl=82', 'Show', '']) {
      expect(parseSettingsLine(line), line).toEqual({ ok: false, reason: 'no-prefix' });
    }
  });

  it('refuses another version or a missing version token as `unknown-version`', () => {
    for (const line of [`${SETTINGS_LINE_PREFIX}v2 ${TAIL}`, `${SETTINGS_LINE_PREFIX}${TAIL}`, SETTINGS_LINE_PREFIX]) {
      expect(parseSettingsLine(line), line).toEqual({ ok: false, reason: 'unknown-version' });
    }
  });

  it('names a missing key', () => {
    expect(parseSettingsLine(`${SETTINGS_LINE_PREFIX}v1 threshold=1.5 ilvl=82`)).toEqual({ ok: false, reason: 'missing-key', key: 'recipe' });
  });

  it.each([
    ['threshold=', 'threshold'],
    ['threshold=1,5', 'threshold'],
    ['threshold=1e3', 'threshold'],
    ['threshold=.5', 'threshold'],
    ['threshold=-1', 'threshold'],
    ['ilvl=80', 'ilvl'],
    ['ilvl=082', 'ilvl'],
    ['recipe=', 'recipe'],
    ['recipe=a=b', 'recipe'],
  ] as const)('names the key of a malformed value: %s', (token, key) => {
    const tokens = TAIL.split(' ').map((existing) => (existing.startsWith(`${key}=`) ? token : existing));
    expect(parseSettingsLine(`${SETTINGS_LINE_PREFIX}v1 ${tokens.join(' ')}`)).toEqual({ ok: false, reason: 'malformed-key', key });
  });

  it('refuses a repeated known key as malformed', () => {
    expect(parseSettingsLine(`${LINE} ilvl=82`)).toEqual({ ok: false, reason: 'malformed-key', key: 'ilvl' });
  });

  it('reads a line from a CRLF file, less its trailing `\\r`', () => {
    expect(parseSettingsLine(`${LINE}\r`)).toEqual({ ok: true, settings: { threshold: 1.5, recipeId: 'perfect', craftingItemLevel: 82 } });
  });

  it('ignores an unknown key and a token with no `key=` form', () => {
    expect(parseSettingsLine(`${LINE} foo=bar bare`)).toEqual({ ok: true, settings: { threshold: 1.5, recipeId: 'perfect', craftingItemLevel: 82 } });
  });
});
