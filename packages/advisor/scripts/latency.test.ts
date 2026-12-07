import { describe, expect, it } from 'vitest';

import { formatTapRecord, type TapRecordInput } from '../src/shell/tap-record.ts';
import { formatReport, latencyReport, nearestRank } from './latency.ts';

const tap = (overrides: Partial<TapRecordInput>): string =>
  formatTapRecord({
    at: '2026-12-06T12:00:00.000Z',
    t0: 100,
    copySent: 101,
    clipboardChange: 131,
    badgeShown: 140,
    outcome: 'empty',
    appVersion: '0.0.0',
    ...overrides,
  });

describe('nearestRank', () => {
  it('takes the value at rank ceil(p/100 * n)', () => {
    const values = Array.from({ length: 20 }, (_, index) => index + 1);
    expect(nearestRank(values, 95)).toBe(19);
    expect(nearestRank([5, 1, 3], 95)).toBe(5);
    expect(nearestRank([7], 95)).toBe(7);
    expect(nearestRank([], 95)).toBeUndefined();
  });
});

describe('the latency report (E02-REQ-11, OKR-2)', () => {
  const log = [
    tap({}),
    tap({ clipboardChange: 161, badgeShown: 170 }),
    tap({ clipboardChange: undefined, badgeShown: 260, outcome: 'no-item-text' }),
    tap({ copySent: undefined, clipboardChange: undefined, badgeShown: undefined, outcome: 'no-item-text' }),
    tap({ copySent: undefined, clipboardChange: undefined, badgeShown: undefined, outcome: 'no-item-text', copySkipped: 'ctrl-released' }),
    tap({ copySent: undefined, clipboardChange: undefined, badgeShown: undefined, outcome: 'no-item-text', copySkipped: 'game-not-in-front' }),
    'not json',
    '',
  ].join('\r\n');

  it('derives copy latency, tap-to-badge and timeouts per tap', () => {
    const report = latencyReport(log);
    expect(report.taps).toHaveLength(6);
    expect(report.skippedLines).toBe(1);
    expect(report.copyLatencies).toEqual([30, 60]);
    expect(report.tapToBadge).toEqual([40, 70, 160]);
    expect(report.timeouts).toBe(1);
    expect(report.copyFailures).toBe(1);
    expect(report.gameNotInFront).toBe(1);
    expect(report.ctrlReleased).toBe(1);
  });

  it('prints the p95 of each and the timeout count', () => {
    const printed = formatReport(latencyReport(log));
    expect(printed).toContain('copy latency p95 (clipboardChange - copySent): 60.0 ms (n = 2, the maximum at n <= 20)');
    expect(printed).toContain('tap-to-badge p95 (badgeShown - t0): 160.0 ms (n = 3, the maximum at n <= 20)');
    expect(printed).toContain('clipboard timeouts (no item text): 1');
    expect(printed).toContain('copy failures (the copy keystroke threw): 1');
    expect(printed).toContain('copies withheld at send time: game not in front 1, Ctrl released 1');
    expect(printed).toContain('copy withheld: ctrl-released');
  });
});

it('names no maximum once the sample is above 20', () => {
  const log = Array.from({ length: 21 }, (_, index) => tap({ clipboardChange: 102 + index })).join('\n');
  expect(formatReport(latencyReport(log))).toContain('copy latency p95 (clipboardChange - copySent): 20.0 ms (n = 21)\n');
});

describe('the outcome counts and verdict coverage (E02-REQ-20, OKR-3)', () => {
  const log = [
    tap({ outcome: 'sell' }),
    tap({ outcome: 'vendor' }),
    tap({ outcome: 'vendor' }),
    tap({ outcome: 'item-text-not-parsed', itemText: 'Item Class: Gloves' }),
    tap({ outcome: 'augment' }),
    tap({ outcome: 'several-tiers', itemText: 'Item Class: Jewels' }),
    tap({ outcome: 'one-modifier' }),
    tap({ outcome: 'tap-error', error: 'index broken' }),
    tap({ outcome: 'no-local-data' }),
    tap({ outcome: 'no-settings-line' }),
    tap({ outcome: 'settings-line-unreadable' }),
    tap({ outcome: 'no-item-text' }),
    tap({ outcome: 'not-magic' }),
    tap({ outcome: 'unidentified' }),
    tap({}),
  ].join('\n');

  it('counts each outcome and the share of Verdicts among taps on magic items with one or two modifiers', () => {
    const report = latencyReport(log);
    expect(Object.fromEntries(report.outcomes)).toEqual({
      sell: 1,
      vendor: 2,
      'item-text-not-parsed': 1,
      augment: 1,
      'several-tiers': 1,
      'one-modifier': 1,
      'tap-error': 1,
      'no-local-data': 1,
      'no-settings-line': 1,
      'settings-line-unreadable': 1,
      'no-item-text': 1,
      'not-magic': 1,
      unidentified: 1,
      empty: 1,
    });
    expect(report.coverage).toEqual({ verdicts: 4, taps: 11 });
  });

  it('prints the counts and the coverage with its base', () => {
    const printed = formatReport(latencyReport(log));
    expect(printed).toMatch(/^ {2}vendor +2$/m);
    expect(printed).toContain('verdict coverage (OKR-3): 36.4% (4 Verdicts of 11 taps; outside the base: empty, no-item-text, not-magic, unidentified)');
  });

  it('prints no share without a tap in the base', () => {
    expect(formatReport(latencyReport(tap({ outcome: 'no-item-text' })))).toContain('verdict coverage (OKR-3): - (0 Verdicts of 0 taps;');
  });
});
