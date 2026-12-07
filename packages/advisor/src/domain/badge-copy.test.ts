import { describe, expect, it } from 'vitest';

import { badgeContentOf } from './badge-content.ts';
import { badgeWords, trayWords } from './badge-copy.ts';
import { NO_VERDICT_CAUSES } from './no-verdict-cause.ts';
import { VERDICTS } from './verdict.ts';

describe('the words of every outcome (E02-REQ-21, INV-14)', () => {
  it.each([...VERDICTS, ...NO_VERDICT_CAUSES])('%s has words and no trust mark', (outcome) => {
    const words = badgeWords(badgeContentOf(outcome));
    expect(words.trim()).not.toBe('');
    expect(words).not.toMatch(/[?!*~†]/);
  });

  it('gives sell, augment and vendor their Verdict content, and every cause its No-Verdict content, with no field for a mark (INV-14)', () => {
    expect(badgeContentOf('sell')).toEqual({ kind: 'verdict', verdict: 'sell' });
    expect(badgeContentOf('augment')).toEqual({ kind: 'verdict', verdict: 'augment' });
    expect(badgeContentOf('vendor')).toEqual({ kind: 'verdict', verdict: 'vendor' });
    expect(badgeContentOf('several-tiers')).toEqual({ kind: 'no-verdict', cause: 'several-tiers' });
  });

  it('tells the Verdicts apart from each other and from every cause', () => {
    const words = [...VERDICTS, ...NO_VERDICT_CAUSES].map((outcome) => badgeWords(badgeContentOf(outcome)));
    expect(new Set(words).size).toBe(words.length);
  });
});

it('names the Local Data version in the tray, or none', () => {
  expect(trayWords('2026-12-06T21:11:47.998Z').tooltip).toContain('2026-12-06T21:11:47.998Z');
  expect(trayWords(undefined).localData).toBe('Local Data: none');
});
