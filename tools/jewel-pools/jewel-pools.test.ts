import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import { jewelPool } from '@poe/core';
import { afterEach, describe, expect, it } from 'vitest';

import { readData, readJewelWeights, readSeedArchetypes, textSink, WEIGHTS_PATH } from '../jewels-curate/fixture.ts';
import { POOLS_PATH, serialisePools, writePools } from './jewel-pools.ts';

/** An INVENTED text for each stat of the fixtures. No fixture holds the real text of them all. */
const STAT_IDS = new Set(`${readFileSync(WEIGHTS_PATH, 'utf8')}${JSON.stringify(readSeedArchetypes())}`.match(/explicit\.stat_\d+/g));
const catalogue = (statIds: Iterable<string>) => ({
  schemaVersion: '1.0.0',
  result: [{ id: 'explicit', label: 'Explicit', entries: [...statIds].map((id) => ({ id, text: '#% increased Yodel' })) }],
});

const scratch: string[] = [];

afterEach(() => {
  for (const directory of scratch.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** A temporary data directory with the three inputs. */
function makeDataDirectory(): string {
  const directory = mkdtempSync(nodePath.join(tmpdir(), 'jewel-pools-'));
  scratch.push(directory);
  mkdirSync(nodePath.join(directory, 'rare-jewels'));
  mkdirSync(nodePath.join(directory, 'catalogue'));
  copyFileSync(WEIGHTS_PATH, nodePath.join(directory, 'weights.json'));
  writeFileSync(nodePath.join(directory, 'catalogue/stats.json'), JSON.stringify(catalogue(STAT_IDS)));
  writeFileSync(nodePath.join(directory, 'rare-jewels/tracked.json'), JSON.stringify({ schemaVersion: '1.0.0', archetypes: readSeedArchetypes(), entries: [] }));
  return directory;
}

const OLD = '{"old":true}\n';

/** Runs with an old file in place, as each run after the first does. */
async function run(dataDirectory: string) {
  const target = nodePath.join(dataDirectory, 'out/jewel-pools.json');
  mkdirSync(nodePath.dirname(target), { recursive: true });
  if (!existsSync(target)) {
    writeFileSync(target, OLD);
  }
  const out = textSink();
  const error = textSink();
  const code = await writePools({ dataDirectory, target, out, error });
  return { code, target, out: out.read(), error: error.read() };
}

describe('writePools', () => {
  it('writes the pool of each type, with one modifier on each line', async () => {
    const { code, target, out, error } = await run(makeDataDirectory());
    expect([code, error]).toEqual([0, '']);
    expect(out).toContain('Sapphire modifiers');
    const sources = { weights: readJewelWeights(), archetypes: readSeedArchetypes(), stats: catalogue(STAT_IDS) };
    const pools = (['Ruby', 'Emerald', 'Sapphire'] as const).map((jewelType) => jewelPool(jewelType, sources));
    expect(readData(target)).toEqual(Object.fromEntries(pools.map((pool) => [pool.jewelType, pool])));
    const modifierLines = readFileSync(target, 'utf8').split('\n').filter((line) => line.includes('"slot"'));
    expect(modifierLines).toHaveLength(pools.reduce((total, { modifiers }) => total + modifiers.length, 0));
  });

  it.each(['weights.json', 'rare-jewels/tracked.json', 'catalogue/stats.json'])('writes nothing and names %s when it is absent', async (name) => {
    const directory = makeDataDirectory();
    rmSync(nodePath.join(directory, name));
    const { code, target, error } = await run(directory);
    expect(code).toBe(1);
    expect(error).toContain(`${nodePath.join(directory, name)} is absent`);
    expect(readFileSync(target, 'utf8')).toBe(OLD);
  });

  it('writes nothing when a modifier has no catalogue text, and names it', async () => {
    const directory = makeDataDirectory();
    writeFileSync(nodePath.join(directory, 'catalogue/stats.json'), JSON.stringify(catalogue(['explicit.stat_1'])));
    const { code, target, error } = await run(directory);
    expect(code).toBe(1);
    expect(error).toMatch(/^jewels:pools: jewel pool: explicit\.stat_\d+ has no catalogue text\n$/);
    expect(readFileSync(target, 'utf8')).toBe(OLD);
  });
});

it('fails, and does not say that it wrote, when the file cannot be written', async () => {
  const directory = makeDataDirectory();
  // A directory stands where the file must go.
  mkdirSync(nodePath.join(directory, 'out/jewel-pools.json/taken'), { recursive: true });
  const { code, out, error } = await run(directory);
  expect([code, out]).toEqual([1, '']);
  expect(error).toMatch(/^jewels:pools: /);
});

it('refuses an unknown argument', () => {
  const script = nodePath.join(import.meta.dirname, 'jewel-pools.ts');
  const refused = spawnSync(process.execPath, [script, '--bogus'], { encoding: 'utf8' });
  expect([refused.status, refused.stdout]).toEqual([1, '']);
  expect(refused.stderr).toContain('usage: pnpm jewels:pools');
});

it('names the file that the worker of the page bundles', () => {
  const workerPath = nodePath.join(nodePath.dirname(POOLS_PATH), 'stash-search.worker.ts');
  expect(readFileSync(workerPath, 'utf8')).toContain(`from './${nodePath.basename(POOLS_PATH)}'`);
});

it('prints an empty list on one line', () => {
  expect(serialisePools([{ jewelType: 'Ruby', modifiers: [], excludedPairs: [] }])).toBe(
    '{\n  "Ruby": {\n    "jewelType": "Ruby",\n    "modifiers": [],\n    "excludedPairs": []\n  }\n}\n',
  );
});
