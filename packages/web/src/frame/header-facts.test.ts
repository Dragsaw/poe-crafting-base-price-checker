import { describe, expect, it } from 'vitest';

import { BASE_REPORT, report, WEIGHTS } from '../test-support/sync-report-fixtures';
import { NOW } from '../test-support/dom';
import { priced, rawEntry, unpriced } from '../test-support/list-fixtures';
import { lastSynced, syncedAt, trackedListEdit, weightsFacts } from './header-facts';

describe('line one', () => {
  it('reads producer, generatedAt as a UTC date, and gamePatch from the header', () => {
    expect(weightsFacts(WEIGHTS)).toEqual([
      { name: 'producer', value: 'poe-mod-weights-producer' },
      { name: 'generatedAt', value: '2026-09-26' },
      { name: 'gamePatch', value: '0.5.5' },
    ]);
  });

  it('leaves all three unknown when weights.json is absent', () => {
    expect(weightsFacts(undefined).map((fact) => fact.value)).toEqual([undefined, undefined, undefined]);
  });
});

describe('line two', () => {
  it('suffixes a file-modified date with (not committed)', () => {
    const edited = report({}, { trackedListEditedAt: { source: 'file-modified', at: '2026-09-26T11:23:42.140Z' } });
    expect(trackedListEdit(edited)).toEqual({ date: '2026-09-26', suffix: ' (not committed)' });
  });

  it('prints a git-author-date bare', () => {
    const edited = report({}, { trackedListEditedAt: { source: 'git-author-date', at: '2026-08-01T10:00:00Z' } });
    expect(trackedListEdit(edited)).toEqual({ date: '2026-08-01', suffix: '' });
  });

  it('is unknown with no edit date, or with no report', () => {
    const figures = { ...BASE_REPORT.figures };
    delete figures.trackedListEditedAt;
    expect(trackedListEdit({ ...BASE_REPORT, figures })).toBeUndefined();
    expect(trackedListEdit(undefined)).toBeUndefined();
  });

  it('reads Last synced as a relative age, and unknown without an instant', () => {
    expect(lastSynced(Date.parse('2026-09-26T11:19:00Z'), NOW)).toBe('41 minutes ago');
    expect(lastSynced(undefined, NOW)).toBeUndefined();
  });
});

describe('the sync age', () => {
  // The newest price is neither first nor last, and the last one sorts after it as text.
  const NEWEST = '2026-12-07T22:01:46.912Z';
  const PRICES = [
    priced(rawEntry('Old'), 1, '2026-12-01T10:00:00Z'),
    priced(rawEntry('Newest'), 1, NEWEST),
    priced(rawEntry('Second'), 1, '2026-12-07T22:01:46Z'),
    unpriced(rawEntry('Searched later'), { state: 'no-listings' }, '2026-12-10T10:00:00Z'),
  ];
  const aborted = report({ runStartedAt: '2026-12-10T23:00:15.783Z' });
  const finished = report({ runStartedAt: '2026-12-10T23:00:15.783Z', runFinishedAt: '2026-12-10T23:05:00.000Z' });

  it.each([
    ['an aborted run', aborted],
    ['a finished run', finished],
  ])('is that of the newest price after %s, never of the run', (_run, syncReport) => {
    const at = syncedAt(syncReport, PRICES);
    expect(at).toBe(Date.parse(NEWEST));
    expect(lastSynced(at, Date.parse('2026-12-11T03:00:08Z'))).toBe('3 days ago');
  });

  it('is unknown without a report, and without a price', () => {
    expect(syncedAt(undefined, PRICES)).toBeUndefined();
    expect(syncedAt(finished, PRICES.slice(-1))).toBeUndefined();
    expect(syncedAt(finished, [])).toBeUndefined();
  });
});
