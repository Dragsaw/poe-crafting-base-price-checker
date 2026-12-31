import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DatasetFileSchema,
  parseEnvelope,
  SUPPORTED_SCHEMA_VERSION,
  SYNC_PROGRESS_SCHEMA_VERSION,
  SYNC_REPORT_SCHEMA_VERSION,
  SyncProgressFileSchema,
  SyncReportFileSchema,
} from '@poe/contracts';
import type { EnvelopeResult } from '@poe/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SYNC_PROFILE_PATHS } from './profile-selection.ts';

/** The files that a rare-jewels run publishes (pnpm test:data). `tracked.data.test.ts` checks the list. */
const { dataset, report, progress } = SYNC_PROFILE_PATHS['rare-jewels'];
const PUBLISHED: readonly (readonly [string, (data: unknown) => EnvelopeResult<unknown>])[] = [
  [dataset, (data) => parseEnvelope(DatasetFileSchema, data)],
  [report, (data) => parseEnvelope(SyncReportFileSchema, data)],
  [progress, (data) => parseEnvelope(SyncProgressFileSchema, data)],
];

/**
 * A file of the crafting bases has the same envelope, so the keys tell the two profiles apart (INV-13).
 * The second start is that of the earlier search (AD-47): its last files, and the records that a report carries with no end.
 */
const KEY_STARTS = ['["rare-jewel-min3",', '["rare-jewel-3mod",'];

function keysOf(file: unknown): readonly string[] {
  const { entries, records, completed } = file as {
    entries?: readonly { entryKey: string }[];
    /** A record of the whole run names no entry. */
    records?: readonly { entryKey?: string }[];
    completed?: readonly string[];
  };
  return completed ?? (entries ?? records ?? []).flatMap(({ entryKey }) => entryKey ?? []);
}

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

function problemOf(location: string, parse: (data: unknown) => EnvelopeResult<unknown>): string | undefined {
  try {
    const result = parse(JSON.parse(readFileSync(location, 'utf8')));
    if (result.ok) {
      const foreign = keysOf(result.value).find((key) => KEY_STARTS.every((start) => !key.startsWith(start)));
      return foreign === undefined ? undefined : `${foreign} is no key of a rare jewel`;
    }
    return result.reason === 'invalid'
      ? result.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
      : `${result.reason} schemaVersion ${result.found}, expected ${result.expected}`;
  } catch (error) {
    return String(error);
  }
}

/** One line for each published file under `root` that does not parse. An absent file is no problem. */
function problemsUnder(root: string): string[] {
  return PUBLISHED.flatMap(([file, parse]) => {
    const location = path.join(root, file);
    const problem = existsSync(location) ? problemOf(location, parse) : undefined;
    return problem === undefined ? [] : `${file}: ${problem}`;
  });
}

const NOW = '2026-12-31T12:00:00.000Z';
const VALID: Readonly<Record<string, unknown>> = {
  [dataset]: { schemaVersion: SUPPORTED_SCHEMA_VERSION, league: 'Standard', generatedAt: NOW, entries: [], currencyRates: [] },
  [report]: {
    runStartedAt: NOW,
    figures: { requestsBySource: { 'tracked-list': 0, 'league-validation': 1, 'session-probe': 0 }, notReachedCount: 0 },
    records: [],
    schemaVersion: SYNC_REPORT_SCHEMA_VERSION,
  },
  [progress]: { schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION, completed: [] },
};

it('each published rare-jewels file that exists parses (E03-REQ-12)', () => {
  expect(problemsUnder(REPO_ROOT)).toEqual([]);
});

describe('the check itself', () => {
  let root = '';

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'poe-published-'));
    await mkdir(path.join(root, 'data/rare-jewels'), { recursive: true });
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  const write = (file: string, contents: string): Promise<void> => writeFile(path.join(root, file), contents);

  it('passes with no published file, and with a valid sample of each', async () => {
    expect(problemsUnder(root)).toEqual([]);

    await Promise.all(Object.entries(VALID).map(([file, sample]) => write(file, JSON.stringify(sample))));

    expect(problemsUnder(root)).toEqual([]);
  });

  async function writeFilesWithKey(entryKey: string): Promise<void> {
    const price = { state: 'no-listings' };
    await write(dataset, JSON.stringify({ ...(VALID[dataset] as object), entries: [{ entryKey, price }] }));
    const records = [
      { kind: 'run-failure', reason: 'unrecoverable-error', message: 'a record with no entry' },
      { kind: 'unresolvable', entryKey, identifier: 'explicit.stat_1', identifierKind: 'statId' },
    ];
    await write(report, JSON.stringify({ ...(VALID[report] as object), records }));
    await write(progress, JSON.stringify({ ...(VALID[progress] as object), completed: [entryKey] }));
  }

  it.each([
    ['present', '["rare-jewel-min3","Ruby","explicit.stat_1","explicit.stat_2","explicit.stat_4"]'],
    ['earlier', '["rare-jewel-3mod","Ruby","explicit.stat_1","explicit.stat_2","explicit.stat_4"]'],
  ])('passes with a key of the %s search in each file (E03-REQ-13)', async (_search, entryKey) => {
    await writeFilesWithKey(entryKey);

    expect(problemsUnder(root)).toEqual([]);
  });

  it('fails on a file of the other profile', async () => {
    const entryKey = '["raw","Solar Amulet",82]';
    await writeFilesWithKey(entryKey);

    expect(problemsUnder(root)).toEqual([dataset, report, progress].map((file) => `${file}: ${entryKey} is no key of a rare jewel`));
  });

  describe.each([dataset, report, progress])('%s', (file) => {
    it.each([
      ['not JSON', '{not json'],
      ['of an unknown major', JSON.stringify({ ...(VALID[file] as object), schemaVersion: '99.0.0' })],
      ['refused by its schema', JSON.stringify({ schemaVersion: '1.0.0' })],
    ])('%s: fails and names the file', async (_label, contents) => {
      await write(file, contents);

      expect(problemsUnder(root)).toEqual([expect.stringContaining(`${file}: `)]);
    });
  });
});
