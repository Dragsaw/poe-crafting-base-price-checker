import { describe, expect, it } from 'vitest';

import { badgeContentOf } from './badge-content.ts';
import { badgeWords, staleMarkWords, trayWords } from './badge-copy.ts';
import { NO_VERDICT_CAUSES } from './no-verdict-cause.ts';
import { VERDICTS } from './verdict.ts';

const OUTCOMES = [...VERDICTS, ...NO_VERDICT_CAUSES];

describe('the words of every outcome (E02-REQ-21, INV-14)', () => {
  it.each(OUTCOMES)('%s has words and no trust mark', (outcome) => {
    const words = badgeWords(badgeContentOf(outcome, false));
    expect(words.trim()).not.toBe('');
    expect(words).not.toMatch(/[?!*~†]/);
  });

  it('gives sell, augment and vendor their Verdict content, and every cause its No-Verdict content, with no trust mark (INV-14)', () => {
    expect(badgeContentOf('sell', false)).toEqual({ kind: 'verdict', verdict: 'sell', stale: false });
    expect(badgeContentOf('augment', false)).toEqual({ kind: 'verdict', verdict: 'augment', stale: false });
    expect(badgeContentOf('vendor', false)).toEqual({ kind: 'verdict', verdict: 'vendor', stale: false });
    expect(badgeContentOf('several-tiers', false)).toEqual({ kind: 'no-verdict', cause: 'several-tiers', stale: false });
  });

  it('names the league cause *other league* (OQ-35)', () => {
    expect(badgeWords(badgeContentOf('other-league', false))).toBe('other league');
  });

  it('tells the Verdicts apart from each other and from every cause', () => {
    const words = OUTCOMES.map((outcome) => badgeWords(badgeContentOf(outcome, false)));
    expect(new Set(words).size).toBe(words.length);
  });
});

describe('the stale mark (E04-REQ-04, INV-17)', () => {
  it.each(OUTCOMES)('keeps the words of %s and adds the mark words from the copy module', (outcome) => {
    const stale = badgeContentOf(outcome, true);
    expect(badgeWords(stale)).toBe(badgeWords(badgeContentOf(outcome, false)));
    expect(staleMarkWords(stale)?.trim()).toBeTruthy();
    expect(staleMarkWords(stale)).not.toMatch(/[?!*~†]/);
    expect(OUTCOMES.map((other) => badgeWords(badgeContentOf(other, false)))).not.toContain(staleMarkWords(stale));
  });

  it('gives a Badge that is not stale no mark', () => {
    expect(staleMarkWords(badgeContentOf('sell', false))).toBeUndefined();
  });
});

it('names the Local Data version in the tray, or none', () => {
  expect(trayWords('2026-12-06T21:11:47.998Z').tooltip).toContain('2026-12-06T21:11:47.998Z');
  expect(trayWords(undefined).localData).toBe('Local Data: none');
});
