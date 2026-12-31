import type { DatasetEntry, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { TEST_LEAGUE } from '../test-support/artifact-server';
import { priced, rawEntry, unpriced } from '../test-support/list-fixtures';
import { leagueRowText, shownLeague, type ShownLeague } from './shown-league';

const belt = rawEntry('Wide Belt');
const ring = rawEntry('Coral Ring');
const amulet = rawEntry('Gold Amulet');
const pruned: TrackedEntry = { ...rawEntry('Lost Belt'), status: 'pruned', prunedReason: 'never sells' };

function chosen(tracked: readonly TrackedEntry[], dataset: readonly DatasetEntry[]): ShownLeague {
  return shownLeague({
    config: { schemaVersion: '1.0.0', league: TEST_LEAGUE, minChunkSearches: 1 },
    tracked: { schemaVersion: '3.0.0', entries: [...tracked] },
    dataset: { schemaVersion: '1.0.0', league: TEST_LEAGUE, generatedAt: '2026-09-26T00:00:00Z', entries: [...dataset], currencyRates: [] },
  });
}

const ACTIVE = { league: TEST_LEAGUE, frozenAt: undefined };

describe('shownLeague (AD-19)', () => {
  it('is the active league with no label while it has one price, however old, first or last in the file', () => {
    const own = priced(belt, 1, '2026-09-01T00:00:00Z');
    const old = priced(ring, 1, '2026-09-20T00:00:00Z', { league: 'Standard' });
    expect(chosen([belt, ring], [own, old])).toEqual(ACTIVE);
    expect(chosen([ring, belt], [old, own])).toEqual(ACTIVE);
  });

  it.each([
    ['first', [ring, belt, amulet]],
    ['in the middle', [belt, ring, amulet]],
    ['last', [belt, amulet, ring]],
  ] as const)('takes league and date of the newest old price when it is %s', (_place, tracked) => {
    const byEntry = new Map([
      [belt, priced(belt, 1, '2026-09-01T00:00:00Z', { league: 'Standard' })],
      [ring, priced(ring, 1, '2026-09-20T00:00:00Z', { league: 'Hardcore' })],
      [amulet, priced(amulet, 1, '2026-09-10T00:00:00Z', { league: 'Standard' })],
    ]);
    const dataset = tracked.flatMap((entry) => byEntry.get(entry) ?? []);
    expect(chosen(tracked, dataset)).toEqual({ league: 'Hardcore', frozenAt: '2026-09-20T00:00:00Z' });
  });

  it('compares instants, so a fraction of a second is newer than its whole second', () => {
    const whole = priced(belt, 1, '2026-09-20T10:00:08Z', { league: 'Standard' });
    const fraction = priced(ring, 1, '2026-09-20T10:00:08.500Z', { league: 'Hardcore' });
    const expected = { league: 'Hardcore', frozenAt: '2026-09-20T10:00:08.500Z' };
    expect(chosen([belt, ring], [whole, fraction])).toEqual(expected);
    expect(chosen([ring, belt], [fraction, whole])).toEqual(expected);
  });

  it('reads no pruned entry: not for the end, nor for the league or the date', () => {
    const old = priced(belt, 1, '2026-09-01T00:00:00Z', { league: 'Standard' });
    const frozen = { league: 'Standard', frozenAt: '2026-09-01T00:00:00Z' };
    expect(chosen([pruned, belt], [priced(pruned, 1, '2026-09-20T00:00:00Z'), old])).toEqual(frozen);
    expect(chosen([pruned, belt], [priced(pruned, 1, '2026-09-20T00:00:00Z', { league: 'Hardcore' }), old])).toEqual(frozen);
  });

  it('counts a price only: a no-listings result ends nothing', () => {
    const old = priced(belt, 1, '2026-09-01T00:00:00Z', { league: 'Standard' });
    const tried = unpriced(ring, { state: 'no-listings' }, '2026-09-20T00:00:00Z', { id: 'new', league: TEST_LEAGUE });
    expect(chosen([ring, belt], [tried, old])).toEqual({ league: 'Standard', frozenAt: '2026-09-01T00:00:00Z' });
  });

  it.each([
    ['no price', []],
    ['a price of a pruned entry only', [priced(pruned, 1, '2026-09-20T00:00:00Z', { league: 'Standard' })]],
    ['a price of an untracked entry only', [priced(amulet, 1, '2026-09-20T00:00:00Z', { league: 'Standard' })]],
  ] as const)('is the active league with no label on %s', (_case, dataset) => {
    expect(chosen([belt, pruned], dataset)).toEqual(ACTIVE);
  });
});

describe('leagueRowText', () => {
  it('is the plain league, or the frozen label with league and date', () => {
    expect(leagueRowText(ACTIVE)).toBe(TEST_LEAGUE);
    expect(leagueRowText({ league: 'Standard', frozenAt: '2026-12-20T09:00:00Z' })).toBe('Frozen prices · Standard · 20 Dec 2026');
  });
});
