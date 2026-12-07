import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { latencyReport } from '../../scripts/latency.ts';
import { REFRESH_LOG_FILE, REFRESH_LOG_ROTATED_FILE, TAP_LOG_FILE, TAP_LOG_ROTATED_FILE } from './app-identity.ts';
import { formatRefreshRecord, RefreshRecordSchema } from './local-data/refresh-record.ts';
import { createRefreshLogFile, createTapLogFile } from './tap-log-file.ts';
import { formatTapRecord } from './tap-record.ts';

const line = (t0: number): string =>
  formatTapRecord({
    at: '2026-12-06T12:00:00.000Z',
    t0,
    copySent: t0 + 1,
    clipboardChange: t0 + 30,
    badgeShown: t0 + 40,
    outcome: 'empty',
    appVersion: '0.0.0',
  });

const directories: string[] = [];

async function freshDirectory(): Promise<string> {
  const directory = await mkdtemp(nodePath.join(tmpdir(), 'advisor-tap-log-'));
  directories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

async function t0sIn(directory: string, name: string): Promise<number[]> {
  const text = await readFile(nodePath.join(directory, name), 'utf8');
  return latencyReport(text).taps.map((tap) => tap.t0);
}

const check = (at: string): string =>
  formatRefreshRecord(at, 'tick', { fetched: { kind: 'unchanged', version: 'v' }, artifacts: { 'dataset.json': 304 } }, { version: 'v', fetchedAt: at });

async function atsIn(directory: string, name: string): Promise<string[]> {
  const text = await readFile(nodePath.join(directory, name), 'utf8');
  return text
    .trimEnd()
    .split('\n')
    .map((entry) => RefreshRecordSchema.parse(JSON.parse(entry)).at);
}

describe('the tap log file (AD-42)', () => {
  it('writes one newline-terminated line per append, which the latency script reads', async () => {
    const directory = await freshDirectory();
    const log = createTapLogFile(directory);
    await log.append(line(100));
    await log.append(line(200));
    const text = await readFile(nodePath.join(directory, TAP_LOG_FILE), 'utf8');
    expect(text).toBe(`${line(100)}\n${line(200)}\n`);
    expect(latencyReport(text).skippedLines).toBe(0);
    expect(await t0sIn(directory, TAP_LOG_FILE)).toEqual([100, 200]);
  });

  it('moves a log above the threshold to the rotated file on the next append', async () => {
    const directory = await freshDirectory();
    await writeFile(nodePath.join(directory, TAP_LOG_FILE), `${line(1)}\n${line(2)}\n`, 'utf8');
    const log = createTapLogFile(directory, 100);
    await log.append(line(3));
    expect(await t0sIn(directory, TAP_LOG_ROTATED_FILE)).toEqual([1, 2]);
    expect(await t0sIn(directory, TAP_LOG_FILE)).toEqual([3]);
  });

  it('keeps the order of appends that are not awaited one by one', async () => {
    const directory = await freshDirectory();
    const log = createTapLogFile(directory);
    const times = Array.from({ length: 10 }, (_, index) => index + 1);
    await Promise.all(times.map((t0) => log.append(line(t0))));
    expect(await t0sIn(directory, TAP_LOG_FILE)).toEqual(times);
  });
});

describe('the refresh log file (E04-REQ-07)', () => {
  it('writes one line per check to its own file, apart from the tap log', async () => {
    const directory = await freshDirectory();
    const log = createRefreshLogFile(directory);
    await log.append(check('2026-12-06T12:00:00.000Z'));
    await log.append(check('2026-12-06T13:00:00.000Z'));
    expect(await atsIn(directory, REFRESH_LOG_FILE)).toEqual(['2026-12-06T12:00:00.000Z', '2026-12-06T13:00:00.000Z']);
    await expect(readFile(nodePath.join(directory, TAP_LOG_FILE), 'utf8')).rejects.toThrow();
  });

  it('rotates to its own rotated file', async () => {
    const directory = await freshDirectory();
    await writeFile(nodePath.join(directory, REFRESH_LOG_FILE), `${check('2026-12-06T12:00:00.000Z')}\n`, 'utf8');
    const log = createRefreshLogFile(directory, 10);
    await log.append(check('2026-12-06T13:00:00.000Z'));
    expect(await atsIn(directory, REFRESH_LOG_ROTATED_FILE)).toEqual(['2026-12-06T12:00:00.000Z']);
    expect(await atsIn(directory, REFRESH_LOG_FILE)).toEqual(['2026-12-06T13:00:00.000Z']);
  });
});
