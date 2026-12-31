import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  CAPTURED_LEAGUE,
  CAPTURED_SEARCH_NAME,
  CAPTURED_TRIPLE,
  rareJewelSearchFixtureName,
  readCapturedFixtures,
} from './captured-fixtures.ts';

const FIXTURES_DIR = fileURLToPath(new URL('../../../../fixtures/', import.meta.url));
const SEARCH_FILE = 'trade-rare-jewel-exact3-search.json';
const FETCH_FILE = 'trade-rare-jewel-exact3-fetch.json';

interface FetchedListing {
  readonly id: string;
  readonly item: { readonly league: string; readonly baseType: string; readonly explicitMods: readonly { readonly hash: string }[] };
}

const readFixture = (file: string): Promise<string> => readFile(path.join(FIXTURES_DIR, file), 'utf8');

describe('the captures of the earlier search (E03-REQ-09)', () => {
  let directory = '';

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'poe-captured-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  const copy = (file: string): Promise<void> => copyFile(path.join(FIXTURES_DIR, file), path.join(directory, file));

  // A constant that moves without a new capture would give an old price to a new league.
  it('hold listings of the league and the triple that the constants name, in the order of the search', async () => {
    const search = JSON.parse(await readFixture(SEARCH_FILE)) as { result: string[] };
    const { result: fetched } = JSON.parse(await readFixture(FETCH_FILE)) as { result: FetchedListing[] };

    expect(fetched.map(({ id }) => id)).toEqual(search.result.slice(0, 10));
    for (const { item } of fetched) {
      expect(item.league).toBe(CAPTURED_LEAGUE);
      expect(item.baseType).toBe(CAPTURED_TRIPLE.jewelType);
      expect(new Set(item.explicitMods.map(({ hash }) => hash))).toEqual(new Set(CAPTURED_TRIPLE.statIds.map((id) => `stat.${id}`)));
    }
  });

  // A failure here means that the search body changed. `fixtures/README.md` states when the name can move without a new capture.
  it('answer the search that the present builder makes for the captured triple and league', () => {
    expect(rareJewelSearchFixtureName(CAPTURED_TRIPLE, CAPTURED_LEAGUE)).toBe(CAPTURED_SEARCH_NAME);
  });

  it('are served under the name of the present search, in the captured league only', async () => {
    const fixtures = await readCapturedFixtures(FIXTURES_DIR);

    expect(fixtures.size).toBe(2);
    expect(fixtures.get(CAPTURED_SEARCH_NAME)).toBe(await readFixture(SEARCH_FILE));
    expect(fixtures.values().toArray()).toContain(await readFixture(FETCH_FILE));
    expect(fixtures.has(rareJewelSearchFixtureName(CAPTURED_TRIPLE, 'Standard'))).toBe(false);
  });

  it.each([
    [SEARCH_FILE, FETCH_FILE],
    [FETCH_FILE, SEARCH_FILE],
  ])('%s alone: refused, and the error names %s', async (present, absent) => {
    await copy(present);

    await expect(readCapturedFixtures(directory)).rejects.toThrow(absent);
  });

  it('a search capture that is no search answer: refused by name', async () => {
    await copy(FETCH_FILE);
    await writeFile(path.join(directory, SEARCH_FILE), '{}');

    await expect(readCapturedFixtures(directory)).rejects.toThrow(`${SEARCH_FILE}: not a search answer`);
  });
});
