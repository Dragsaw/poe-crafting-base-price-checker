import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { RARE_JEWELS_TRACKED_SCHEMA_VERSION, rareJewelCanonicalKey } from '@poe/contracts';
import type { CurrencyRate, RareJewelTrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { dryRun, readRepositorySnapshot } from '../dry-run.ts';
import type { DryRunSnapshot } from '../dry-run.ts';
import { LEAGUES_FIXTURE_NAME } from '../pricing/fixture-names.ts';
import { CAPTURED_LEAGUE, CAPTURED_TRIPLE, rareJewelSearchFixtureName } from '../rare-jewels/captured-fixtures.ts';
import { capturedObservation } from '../rare-jewels/captured-price.test-support.ts';
import { pricedEntry, rareDatasetText } from '../rare-jewels/triples.test-support.ts';
import { frozenSnapshot } from './frozen-snapshot.test-support.ts';

const CAPTURED: RareJewelTrackedEntry = {
  kind: 'rare-jewel-3mod',
  ...CAPTURED_TRIPLE,
  split: '2P+1S',
  archetypeTags: ['caster'],
  status: 'active',
};
/** The same statIds on another jewel type: only the request tells it from the captured triple. */
const OTHER: RareJewelTrackedEntry = { ...CAPTURED, jewelType: 'Ruby', archetypeTags: ['melee'] };
const PRUNED: RareJewelTrackedEntry = { ...CAPTURED, jewelType: 'Emerald', archetypeTags: ['bow'], status: 'pruned', prunedReason: 'x' };
const [prefix1, prefix2, suffix] = CAPTURED_TRIPLE.statIds;

const TRACKED = JSON.stringify({
  schemaVersion: RARE_JEWELS_TRACKED_SCHEMA_VERSION,
  archetypes: ([['caster', 'Sapphire'], ['melee', 'Ruby'], ['bow', 'Emerald']] as const).map(([id, jewelType]) => ({
    id,
    name: id,
    jewelType,
    summary: '',
    prefixStatIds: [prefix1, prefix2],
    suffixStatIds: [suffix],
  })),
  entries: [CAPTURED, OTHER, PRUNED],
});

const [capturedKey, otherKey, prunedKey] = [CAPTURED, OTHER, PRUNED].map((entry) => rareJewelCanonicalKey(entry));

/** Its own leagues answer: a new recording of the shared one can lack the league of the capture. */
const LEAGUES = JSON.stringify({ result: [{ id: 'Standard' }, { id: CAPTURED_LEAGUE }] });

async function rareSnapshot(league: string = CAPTURED_LEAGUE): Promise<DryRunSnapshot> {
  const snapshot = await frozenSnapshot('rare-jewels', league);
  return { ...snapshot, tracked: TRACKED, fixtures: new Map([...snapshot.fixtures, [LEAGUES_FIXTURE_NAME, LEAGUES]]) };
}

async function rareDryRun(league?: string) {
  return dryRun(await rareSnapshot(league), { profile: 'rare-jewels' });
}

describe('dryRun under rare-jewels (E03-REQ-09)', () => {
  it('prices the captured triple from the two captures and leaves the other request unrecorded', async () => {
    const snapshot = await rareSnapshot();
    const { rates } = JSON.parse(snapshot.currencies ?? '') as { rates: CurrencyRate[] };
    const { league, sampleSize, priceDivine } = capturedObservation(rates);

    const report = await dryRun(snapshot, { profile: 'rare-jewels' });

    expect(report.outcome).toBe('completed');
    expect(report.entries).toEqual([
      expect.objectContaining({
        entryKey: capturedKey,
        price: {
          state: 'priced',
          observation: expect.objectContaining({
            league,
            sampleSize,
            priceDivine: expect.closeTo(priceDivine, 6) as number,
          }) as unknown,
        },
      }),
    ]);
    expect(report.unrecorded).toEqual([otherKey]);
    expect(report.report?.figures.requestsBySource['tracked-list']).toBe(2);
    expect(new Set(report.dataset?.entries.map(({ entryKey }) => entryKey))).toEqual(new Set([capturedKey, otherKey, prunedKey]));
  });

  it('gives no price of the captured league under another one', async () => {
    const report = await rareDryRun('Standard');

    expect(report.outcome).toBe('completed');
    expect(report.entries).toEqual([]);
    expect(new Set(report.unrecorded)).toEqual(new Set([capturedKey, otherKey]));
  });

  it('carries the published prices of its own dataset and takes the clock from it', async () => {
    const published = pricedEntry(OTHER, CAPTURED_LEAGUE, '2026-12-31T06:00:00.000Z');
    const dataset = rareDatasetText(CAPTURED_LEAGUE, [published]);

    const report = await dryRun({ ...(await rareSnapshot()), dataset }, { profile: 'rare-jewels' });

    expect(report.dataset?.generatedAt).toBe(published.lastAttemptedAt);
    expect(report.dataset?.entries.find(({ entryKey }) => entryKey === otherKey)).toEqual(published);
  });

  it('reads the four files of its own profile, not the root ones', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'poe-rare-snapshot-'));
    try {
      await mkdir(path.join(directory, 'rare-jewels'));
      const files = ['tracked', 'dataset', 'sync-report', 'sync-progress'];
      await Promise.all(
        files.flatMap((name) => [
          writeFile(path.join(directory, `${name}.json`), `root ${name}`),
          writeFile(path.join(directory, 'rare-jewels', `${name}.json`), `rare ${name}`),
        ]),
      );

      const { tracked, dataset, report, progress } = await readRepositorySnapshot(directory, 'rare-jewels');

      expect([tracked, dataset, report, progress]).toEqual(files.map((name) => `rare ${name}`));
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('reads the captures for its own profile only, so a fault in one cannot stop the crafting bases (INV-15)', async () => {
    const capture = rareJewelSearchFixtureName(CAPTURED_TRIPLE, CAPTURED_LEAGUE);

    const [rare, crafting] = [await frozenSnapshot('rare-jewels'), await frozenSnapshot('crafting-bases')];

    expect(rare.fixtures.has(capture)).toBe(true);
    expect(crafting.fixtures.has(capture)).toBe(false);
  });

  it('names the progress file of its own profile when that file is invalid', async () => {
    await expect(dryRun({ ...(await rareSnapshot()), progress: '{}' }, { profile: 'rare-jewels' })).rejects.toThrow(
      'data/rare-jewels/sync-progress.json: invalid',
    );
  });
});
