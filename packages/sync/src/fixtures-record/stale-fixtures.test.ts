import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, it, vi } from 'vitest';

import { removeStalePricingFixtures } from '../fixtures-record.ts';

it('removes only the stale digest files, never the exact-three captures (E03-REQ-07)', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'poe-stale-fixtures-'));
  const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const written = 'trade-search-aa.json';
  const stale = ['trade-fetch-cc.json', 'trade-search-bb.json'];
  const kept = [
    'README.md',
    'trade-data-leagues.json',
    'trade-rare-jewel-exact3-fetch.json',
    'trade-rare-jewel-exact3-search.json',
    written,
  ];
  try {
    await Promise.all([...stale, ...kept].map((name) => writeFile(path.join(directory, name), '{}')));

    await removeStalePricingFixtures(directory, [path.join(directory, written)]);

    const left = await readdir(directory);
    expect(new Set(left)).toEqual(new Set(kept));
    expect(stdout.mock.calls.map(([line]) => line)).toEqual(
      stale.map((name) => `removed ${path.join(directory, name)}\n`),
    );
  } finally {
    stdout.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});
