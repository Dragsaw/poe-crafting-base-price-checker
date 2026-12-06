import { existsSync, readFileSync } from 'node:fs';
import nodePath from 'node:path';

import { APP_NAME, TAP_LOG_FILE, TAP_LOG_ROTATED_FILE } from '../src/shell/app-identity.ts';
import { type TapRecord, TapRecordSchema } from '../src/shell/tap-record.ts';

// Reads AD-42's tap log and prints the E02 skeleton gate figures (AD-34, OKR-2).
// Usage: `pnpm advisor:latency [log file ...]`. With no argument it reads the Advisor's `userData`.

export interface LatencyReport {
  readonly taps: readonly TapRecord[];
  readonly skippedLines: number;
  readonly copyLatencies: readonly number[];
  readonly tapToBadge: readonly number[];
  readonly timeouts: number;
  readonly copyFailures: number;
  readonly gameNotInFront: number;
  readonly ctrlReleased: number;
}

/** Nearest-rank percentile: the smallest value with at least `p` percent of values at or below it. */
export function nearestRank(values: readonly number[], p: number): number | undefined {
  if (values.length === 0) {
    return undefined;
  }
  const sorted = values.toSorted((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1];
}

const copyLatency = (tap: TapRecord): number | undefined =>
  tap.copySent === null || tap.clipboardChange === null ? undefined : tap.clipboardChange - tap.copySent;

const tapToBadgeOf = (tap: TapRecord): number | undefined => (tap.badgeShown === null ? undefined : tap.badgeShown - tap.t0);

export function latencyReport(text: string): LatencyReport {
  const taps: TapRecord[] = [];
  let skippedLines = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') {
      continue;
    }
    try {
      taps.push(TapRecordSchema.parse(JSON.parse(line)));
    } catch {
      skippedLines += 1;
    }
  }
  const copyLatencies = taps.map((tap) => copyLatency(tap)).filter((value) => value !== undefined);
  const tapToBadge = taps.map((tap) => tapToBadgeOf(tap)).filter((value) => value !== undefined);
  const timeouts = taps.filter((tap) => tap.copySent !== null && tap.clipboardChange === null).length;
  const copyFailures = taps.filter((tap) => tap.copySent === null && tap.copySkipped === null).length;
  const gameNotInFront = taps.filter((tap) => tap.copySkipped === 'game-not-in-front').length;
  const ctrlReleased = taps.filter((tap) => tap.copySkipped === 'ctrl-released').length;
  return { taps, skippedLines, copyLatencies, tapToBadge, timeouts, copyFailures, gameNotInFront, ctrlReleased };
}

const ms = (value: number | undefined): string => (value === undefined ? '-' : `${value.toFixed(1)} ms`);

/** At 20 values or fewer, the nearest-rank p95 is the largest value; the line says so. */
const p95Line = (label: string, values: readonly number[]): string =>
  `${label}: ${ms(nearestRank(values, 95))} (n = ${values.length}${values.length > 0 && values.length <= 20 ? ', the maximum at n <= 20' : ''})`;

export function formatReport(report: LatencyReport): string {
  const rows = report.taps.map((tap, index) => {
    const copy = copyLatency(tap);
    const badge = tapToBadgeOf(tap);
    const skip = tap.copySkipped === null ? '' : `  copy withheld: ${tap.copySkipped}`;
    return `${String(index + 1).padStart(3)}  ${tap.at}  ${tap.outcome.padEnd(12)}  copy ${ms(copy).padStart(9)}  tap-to-badge ${ms(badge).padStart(9)}${skip}`;
  });
  return [
    ...rows,
    '',
    `taps: ${report.taps.length}  unreadable lines: ${report.skippedLines}`,
    p95Line('copy latency p95 (clipboardChange - copySent)', report.copyLatencies),
    p95Line('tap-to-badge p95 (badgeShown - t0)', report.tapToBadge),
    `clipboard timeouts (no item text): ${report.timeouts}`,
    `copy failures (the copy keystroke threw): ${report.copyFailures}`,
    `copies withheld at send time: game not in front ${report.gameNotInFront}, Ctrl released ${report.ctrlReleased}`,
    '',
  ].join('\n');
}

/** The rotated file first, so the lines stay in time order. */
function defaultLogFiles(): string[] {
  const userData = nodePath.join(process.env.APPDATA ?? '', APP_NAME);
  return [TAP_LOG_ROTATED_FILE, TAP_LOG_FILE].map((name) => nodePath.join(userData, name)).filter((file) => existsSync(file));
}

if (import.meta.main) {
  // `pnpm advisor:latency` runs in `packages/advisor`; a relative path is the owner's, from `INIT_CWD`.
  const base = process.env.INIT_CWD ?? process.cwd();
  const files = process.argv.length > 2 ? process.argv.slice(2).map((file) => nodePath.resolve(base, file)) : defaultLogFiles();
  if (files.length === 0) {
    process.stderr.write(`advisor-latency: no tap log under %APPDATA%\\${APP_NAME}; pass a log file path\n`);
    process.exitCode = 1;
  } else {
    const text = files.map((file) => readFileSync(file, 'utf8')).join('\n');
    process.stdout.write(formatReport(latencyReport(text)));
  }
}
