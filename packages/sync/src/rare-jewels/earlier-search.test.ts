import { DatasetFileSchema, SYNC_REPORT_SCHEMA_VERSION, SyncProgressFileSchema, SyncReportFileSchema } from '@poe/contracts';
import type { DatasetEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { LEAGUE } from '../sync-batch/test-support.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { progressText, RARE_PATHS } from './test-support.ts';
import { A, B, C, pricedEntry, PRUNED, rareBatch, rareDatasetText, rareTrackedText, searchedKeys } from './triples.test-support.ts';

// Literals: a key from the present builder could not be one of the earlier search (AD-47, INV-23).
const OLD_A = '["rare-jewel-3mod","Ruby","explicit.stat_1","explicit.stat_2","explicit.stat_4"]';
const OLD_B = '["rare-jewel-3mod","Ruby","explicit.stat_1","explicit.stat_3","explicit.stat_4"]';
const OLD_C = '["rare-jewel-3mod","Ruby","explicit.stat_1","explicit.stat_4","explicit.stat_5"]';
const NEW_A = '["rare-jewel-min3","Ruby","explicit.stat_1","explicit.stat_2","explicit.stat_4"]';
const NEW_B = '["rare-jewel-min3","Ruby","explicit.stat_1","explicit.stat_3","explicit.stat_4"]';
const NEW_C = '["rare-jewel-min3","Ruby","explicit.stat_1","explicit.stat_4","explicit.stat_5"]';
const NEW_PRUNED = '["rare-jewel-min3","Ruby","explicit.stat_2","explicit.stat_3","explicit.stat_4"]';

const LATER = '2026-09-26T13:00:00.000Z';
const search = { lastSearchId: 'old', lastSearchLeague: LEAGUE };

/** The last attempts run against the key order, so an order that reads them is not the key order. */
const OLD_ENTRIES: readonly DatasetEntry[] = [
  { ...pricedEntry(A, LEAGUE, '2026-09-26T11:00:00.000Z'), entryKey: OLD_A },
  { entryKey: OLD_B, price: { state: 'no-listings' }, lastAttemptedAt: '2026-09-26T10:00:00.000Z', ...search },
  { entryKey: OLD_C, price: { state: 'unresolvable' }, lastAttemptedAt: '2026-09-26T09:00:00.000Z', ...search },
];

const oldProgress = (fields: Record<string, unknown> = {}): string => progressText({ completed: [OLD_A, OLD_B, OLD_C], ...fields });

const OLD_RECORD = { kind: 'unresolvable', entryKey: OLD_C, identifier: 'explicit.stat_5', identifierKind: 'statId' } as const;
const OLD_REPORT = JSON.stringify({
  schemaVersion: SYNC_REPORT_SCHEMA_VERSION,
  runStartedAt: '2026-09-26T09:00:00.000Z',
  figures: { requestsBySource: { 'tracked-list': 0, 'league-validation': 1, 'session-probe': 0 }, notReachedCount: 0 },
  records: [OLD_RECORD],
});

const oldFiles = (progress: string) => ({
  [RARE_PATHS.report]: { contents: OLD_REPORT },
  [RARE_PATHS.tracked]: { contents: rareTrackedText([C, PRUNED, B, A]) },
  [RARE_PATHS.dataset]: { contents: rareDatasetText(LEAGUE, OLD_ENTRIES) },
  [RARE_PATHS.progress]: { contents: progress },
});

describe('a run on the files of the earlier search (E03-REQ-13)', () => {
  it.each([
    ['no pause', {}],
    ['an expired pause', { notBefore: '2026-09-26T11:30:00.000Z' }],
  ])('%s: searches each active triple once, in key order, and writes no old key (INV-23)', async (_label, fields) => {
    const { run, fs, http, out, changes } = rareBatch({ seeded: oldFiles(oldProgress(fields)) });

    expect(await run()).toBe(0);

    expect(out).toEqual(['pnpm sync:batch: completed, 3 completed']);
    expect(searchedKeys(http.requests)).toEqual([NEW_A, NEW_B, NEW_C]);
    const { entries } = DatasetFileSchema.parse(JSON.parse((await fs.readTextFile(RARE_PATHS.dataset)) ?? ''));
    expect(Object.fromEntries(entries.map(({ entryKey, price }) => [entryKey, price.state]))).toEqual({
      [NEW_A]: 'priced',
      [NEW_B]: 'priced',
      [NEW_C]: 'priced',
      [NEW_PRUNED]: 'not-yet-synced',
    });
    const { completed } = SyncProgressFileSchema.parse(JSON.parse((await fs.readTextFile(RARE_PATHS.progress)) ?? ''));
    expect(completed).toEqual([NEW_A, NEW_B, NEW_C]);
    // One write, so the dataset above is the first one after the old file.
    expect(changes.filter((path) => path === RARE_PATHS.dataset)).toHaveLength(1);
    // A report carries each earlier record, as it does for an entry that left the list. A record holds no price.
    const { records } = SyncReportFileSchema.parse(JSON.parse((await fs.readTextFile(RARE_PATHS.report)) ?? ''));
    expect(records).toEqual([OLD_RECORD]);
  });

  it('obeys a trade pause beside old completed keys, with no request (INV-7)', async () => {
    const progress = oldProgress({ notBefore: LATER });
    const { run, fs, http, out } = rareBatch({ seeded: oldFiles(progress) });

    expect(await run()).toBe(0);

    expect(out).toEqual([`pnpm sync:batch: deferred until ${LATER}, 0 completed`]);
    expect(http.requests).toEqual([]);
    expect(await fs.readTextFile(RARE_PATHS.progress)).toBe(progress);
  });

  it('obeys a login hold-off beside old completed keys, and keeps it in the new progress file (INV-7)', async () => {
    const { run, fs, http, auth } = rareBatch({
      seeded: oldFiles(oldProgress({ authHoldOffUntil: LATER })),
      env: { [SESSION_COOKIE_ENV_VAR]: 'k'.repeat(32) },
    });

    expect(await run()).toBe(0);

    expect(auth.map(({ line }) => line)).toEqual([expect.stringContaining(`unauthenticated (held-off): until ${LATER}`)]);
    expect(http.requests.filter(({ headers }) => headers['cookie'] !== undefined)).toEqual([]);
    const progress = SyncProgressFileSchema.parse(JSON.parse((await fs.readTextFile(RARE_PATHS.progress)) ?? ''));
    expect(progress).toMatchObject({ completed: [NEW_A, NEW_B, NEW_C], authHoldOffUntil: LATER });
  });
});
