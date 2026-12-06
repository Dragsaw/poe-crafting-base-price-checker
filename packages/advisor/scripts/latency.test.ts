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
