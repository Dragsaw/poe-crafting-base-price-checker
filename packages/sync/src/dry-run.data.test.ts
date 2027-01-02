import { execFile } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';

import { DatasetFileSchema, rareJewelCanonicalKey, RareJewelTrackedFileSchema, SyncReportFileSchema } from '@poe/contracts';
import type { DatasetEntry, DatasetFile, SyncReportFile, SyncRunRecord } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { dryRun, readRepositorySnapshot } from './dry-run.ts';
import { LeagueMismatchError } from './league/league-gate.ts';
import { LEAGUES_FIXTURE_NAME } from './pricing/fixture-names.ts';
import { SYNC_PROFILE_ENV_VAR } from './rare-jewels/profile-selection.ts';

/** The dry-run script over the live data/ (pnpm test:data); dry-run.test.ts has the write guard. */
const SCRIPT = fileURLToPath(new URL('dry-run.ts', import.meta.url));
const DATA_DIR = fileURLToPath(new URL('../../../data', import.meta.url));

interface Run {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Spawns the script the way `pnpm sync:dry` does, with both streams piped and only the given profile set. */
function runScript(arguments_: readonly string[] = [], profile?: string): Promise<Run> {
  // A child gets no variable whose value is `undefined`, so an inherited profile is removed.
  const environment = { ...process.env, [SYNC_PROFILE_ENV_VAR]: profile };
  return new Promise((resolve) => {
    // The live report outgrows the 1 MiB default buffer, and an overrun kills the child.
    const child = execFile(process.execPath, [SCRIPT, ...arguments_], { encoding: 'utf8', maxBuffer: Infinity, env: environment }, (_error, stdout, stderr) => {
      resolve({ code: child.exitCode, stdout, stderr });
    });
  });
}

/** Every path under `data/` with its size and modification time. */
function snapshot(directory: string): Record<string, string> {
  const found: Record<string, string> = {};
  let names: string[];
  try {
    names = readdirSync(directory);
  } catch {
    return found;
  }
  for (const name of names) {
    const path = nodePath.join(directory, name);
    const stats = statSync(path);
    if (stats.isDirectory()) {
      Object.assign(found, snapshot(path));
    } else {
      found[path] = `${String(stats.size)}:${String(stats.mtimeMs)}`;
    }
  }
  return found;
}

function mismatchesOf(report: SyncReportFile | null): SyncRunRecord[] {
  return (report?.records ?? []).filter(({ kind }) => kind === 'league-mismatch');
}

/** The report carries the records of earlier runs (FR-25), so only a mismatch that is not in `previous` is of this run. */
function expectNoNewMismatch(written: SyncReportFile | null, previous: SyncReportFile): void {
  expect(mismatchesOf(written)).toEqual(mismatchesOf(previous));
}

describe('pnpm sync:dry over the live data/', () => {
  // Two cold child processes over the live data/ outrun the 5 s default on CI runners.
  it('exits 0, prints the same parseable JSON twice, and writes nothing to disk', { timeout: 30_000 }, async () => {
    const before = snapshot(DATA_DIR);

    const first = await runScript();
    const second = await runScript();

    expect(first.code, first.stderr).toBe(0);
    expect(second.code, second.stderr).toBe(0);
    expect(second.stdout).toBe(first.stdout);
    expect(first.stderr).toBe('pnpm sync:dry: profile crafting-bases\n');

    const report = JSON.parse(first.stdout) as Record<string, unknown>;
    // The optional keys depend on the real data: `unrecorded` on an entry the
    // fixture workload does not cover, `notBefore` on a pending penalty in
    // `data/sync-progress.json`.
    expect(Object.keys(report)).toEqual([
      'outcome',
      'completed',
      'entries',
      'progress',
      'dataset',
      'records',
      'report',
      ...['unrecorded', 'pinnedStarvation', 'notBefore'].filter((key) => Object.hasOwn(report, key)),
    ]);
    expect(report['outcome']).toBe('completed');
    // Printed as written: the schema accepts it and its keys are in declared order.
    expect(DatasetFileSchema.safeParse(report['dataset']).success).toBe(true);
    expect(Object.keys(report['dataset'] as object)).toEqual([
      'schemaVersion',
      'league',
      'generatedAt',
      'entries',
      'currencyRates',
    ]);

    // The run-report assertion Story 1.5 left open: the schema accepts it, in
    // declared key order, with all three sources present.
    expect(SyncReportFileSchema.safeParse(report['report']).success).toBe(true);
    const printed = report['report'] as SyncReportFile;
    expect(Object.keys(printed)).toEqual(['runStartedAt', 'runFinishedAt', 'figures', 'records', 'schemaVersion']);
    expect(Object.keys(printed.figures.requestsBySource).toSorted((a, b) => Number(a > b) - Number(a < b))).toEqual([
      'league-validation',
      'session-probe',
      'tracked-list',
    ]);
    // The league gate ran once, against the recorded leagues fixture (Story 1.11).
    expect(printed.figures.requestsBySource['league-validation']).toBe(1);
    const previous = SyncReportFileSchema.parse(JSON.parse(readFileSync(nodePath.join(DATA_DIR, 'sync-report.json'), 'utf8')));
    expectNoNewMismatch(printed, previous);

    expect(snapshot(DATA_DIR)).toEqual(before);
  });

  it('passes with a carried mismatch for the configured league', { timeout: 30_000 }, async () => {
    const live = await readRepositorySnapshot();
    const { league } = JSON.parse(live.config ?? '') as { league: string };
    const published = SyncReportFileSchema.parse(JSON.parse(live.report ?? ''));
    const carried: SyncRunRecord = { kind: 'league-mismatch', configuredLeague: league, availableLeagues: ['Standard'] };
    const previous = { ...published, records: [...published.records, carried] };

    const report = await dryRun({ ...live, report: JSON.stringify(previous) });

    expect(report.outcome).toBe('completed');
    expect(report.report?.records).toContainEqual(carried);
    expectNoNewMismatch(report.report, previous);
  });

  // The gate rejects the run, and the exit code 0 that the first test expects depends on that.
  it('fails on a mismatch of this run', { timeout: 30_000 }, async () => {
    const live = await readRepositorySnapshot();
    const fixtures = new Map(live.fixtures).set(LEAGUES_FIXTURE_NAME, JSON.stringify({ result: [{ id: 'Standard' }] }));

    await expect(dryRun({ ...live, fixtures })).rejects.toBeInstanceOf(LeagueMismatchError);
  });

  it('rare-jewels: exits 0, names the profile, prints one JSON document and writes nothing (E03-REQ-09)', { timeout: 30_000 }, async () => {
    const before = snapshot(DATA_DIR);

    const run = await runScript([], 'rare-jewels');

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toMatch(/^pnpm sync:dry: profile rare-jewels\n/);
    const report = JSON.parse(run.stdout) as Record<string, unknown>;
    expect(report['outcome']).toBe('completed');
    // The keys of its own list: the crafting bases also complete under this schema.
    const list = RareJewelTrackedFileSchema.parse(JSON.parse(readFileSync(nodePath.join(DATA_DIR, 'rare-jewels/tracked.json'), 'utf8')));
    const { entries } = DatasetFileSchema.parse(report['dataset']);
    expect(new Set(entries.map(({ entryKey }) => entryKey))).toEqual(new Set(list.entries.map((entry) => rareJewelCanonicalKey(entry))));
    expect(snapshot(DATA_DIR)).toEqual(before);
  });

  // One cold child over the live data/ nears the 5 s default when other test runs load the machine.
  it('--at sets the clock explicitly and writes nothing to disk', { timeout: 30_000 }, async () => {
    const before = snapshot(DATA_DIR);
    const at = '2026-06-01T00:00:00.000Z';

    const run = await runScript(['--at', at]);

    expect(run.code, run.stderr).toBe(0);
    const report = JSON.parse(run.stdout) as { entries: DatasetEntry[]; dataset: DatasetFile };
    // Only the entries this run priced are stamped; a skipped one keeps its stamp.
    const stamped = new Set(report.entries.map((entry) => entry.entryKey));
    for (const entry of report.dataset.entries) {
      if (!stamped.has(entry.entryKey)) {
        continue;
      }
      expect(entry.lastAttemptedAt, entry.entryKey).toBe(at);
    }
    expect(snapshot(DATA_DIR)).toEqual(before);
  });
});
