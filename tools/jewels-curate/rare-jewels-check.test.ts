import { copyFileSync, mkdirSync } from 'node:fs';

import type { RareJewelTrackedEntry } from '@poe/contracts';
import { afterEach, describe, expect, it } from 'vitest';

import { tripleOf } from './candidates.ts';
import { readSeed, readSeedArchetypes, sandboxPool, textSink, WEIGHTS_PATH } from './fixture.ts';
import { checkList, main, parseListPath } from './rare-jewels-check.ts';

const SWORDS = 'explicit.stat_83050999';
const MACES = 'explicit.stat_1181419800';
const FIRE_RESISTANCE = 'explicit.stat_4095671657';
const SHIELD = 'explicit.stat_2482852589';
const FOCUS = 'explicit.stat_3174700878';
/** GM-70: absent from the partial `Sapphire` suffix pool. */
const BARRIERS = 'explicit.stat_3102607795';

const archetypes = [
  { id: 'ruby', name: 'Ruby', jewelType: 'Ruby', summary: '', prefixStatIds: [SWORDS, MACES], suffixStatIds: [FIRE_RESISTANCE] },
  { id: 'sapphire', name: 'Sapphire', jewelType: 'Sapphire', summary: '', prefixStatIds: [SHIELD, FOCUS], suffixStatIds: [BARRIERS] },
];

function entry(jewelType: 'Ruby' | 'Sapphire', stats: readonly [string, string, string]): RareJewelTrackedEntry {
  const { statIds } = tripleOf(jewelType, stats);
  return { kind: 'rare-jewel-3mod', jewelType, split: '2P+1S', statIds, archetypeTags: [jewelType.toLowerCase()], status: 'active' };
}

const ILLEGAL = entry('Ruby', [SWORDS, MACES, FIRE_RESISTANCE]);
const UNLISTED = entry('Sapphire', [SHIELD, FOCUS, BARRIERS]);
const keyOf = ({ jewelType, statIds }: RareJewelTrackedEntry) => tripleOf(jewelType, statIds).key;

/** The prefix stats of each jewel type. */
const PREFIXES = new Map(
  Map.groupBy(readSeedArchetypes(), ({ jewelType }) => jewelType)
    .entries()
    .map(([jewelType, group]) => [jewelType, group.flatMap(({ prefixStatIds }) => prefixStatIds)] as const),
);

const { open, clear } = sandboxPool();
afterEach(clear);

function check(entries: readonly unknown[], weights = WEIGHTS_PATH) {
  const sandbox = open();
  const list = `${sandbox.directory}/list.json`;
  sandbox.write(list, { schemaVersion: '1.0.0', archetypes, entries });
  return checkPath(list, weights);
}

function checkPath(list: string, weights = WEIGHTS_PATH) {
  const out = textSink();
  const error = textSink();
  const code = checkList({ list, weights, out, error });
  return { code, out: out.read(), error: error.read() };
}

describe('checkList', () => {
  it('exits 1 on a GM-15 violation and names the triple and the check', () => {
    const { code, out } = check([ILLEGAL]);
    expect(code).toBe(1);
    expect(out).toContain(`${keyOf(ILLEGAL)} rare-jewel-mod-group:`);
    expect(out).toContain('unvalidated: 0\n');
  });

  it('exits 0 on a stat that a partial pool does not list, and lists the entry with its reason', () => {
    const { code, out } = check([UNLISTED]);
    expect(code).toBe(0);
    expect(out).toContain(`${keyOf(UNLISTED)} partial-pool\n`);
    expect(out).toContain('violations: 0\n');
  });

  it('exits 1 on both and prints both', () => {
    const { code, out } = check([ILLEGAL, UNLISTED]);
    expect(code).toBe(1);
    expect(out).toContain(`${keyOf(ILLEGAL)} rare-jewel-mod-group:`);
    expect(out).toContain(`${keyOf(UNLISTED)} partial-pool\n`);
  });

  it('finds no violation in the seed and lists the 48 triples of GM-70', () => {
    const sandbox = open();
    const list = `${sandbox.directory}/seed.json`;
    const entries = readSeed().map(({ className, statIds, archetypeTags, status, statusReason }) => {
      const prefixes = new Set(PREFIXES.get(className));
      return {
        kind: 'rare-jewel-3mod',
        jewelType: className,
        split: statIds.filter((statId) => prefixes.has(statId)).length === 2 ? '2P+1S' : '1P+2S',
        statIds: tripleOf(className, statIds).statIds,
        archetypeTags,
        status,
        ...((status === 'pruned') && { prunedReason: statusReason }),
      };
    });
    sandbox.write(list, { schemaVersion: '1.0.0', archetypes: readSeedArchetypes(), entries });
    const { code, out, error } = checkPath(list);
    expect(error).toBe('');
    expect(code).toBe(0);
    expect(out).toContain('2982 active entries\nviolations: 0\nunvalidated: 48\n');
  });

  it('does not judge a pruned entry', () => {
    expect(check([{ ...ILLEGAL, status: 'pruned', prunedReason: 'clash' }]).code).toBe(0);
  });

  it('marks every active entry without a Weights File and exits 0', () => {
    const { code, out } = check([ILLEGAL, UNLISTED], `${open().directory}/absent.json`);
    expect(code).toBe(0);
    expect(out).toContain(`${keyOf(ILLEGAL)} weights-absent\n`);
    expect(out).toContain(`${keyOf(UNLISTED)} weights-absent\n`);
  });

  it('exits 1 with the path of an absent list, a refused list and a refused Weights File', () => {
    const sandbox = open();
    const absent = `${sandbox.directory}/absent.json`;
    expect(checkPath(absent)).toMatchObject({ code: 1, error: expect.stringContaining(`${absent} is absent`) as unknown });

    const refused = check([{ ...ILLEGAL, jewelType: 'Diamond' }]);
    expect(refused.code).toBe(1);
    expect(refused.error).toContain('list.json is refused');
    expect(refused.error).toContain('jewelType');

    const weights = `${sandbox.directory}/weights.json`;
    sandbox.write(weights, { schemaVersion: '6.0.0' });
    const old = check([UNLISTED], weights);
    expect(old.code).toBe(1);
    expect(old.error).toContain(`${weights} is refused: unknown-major schemaVersion 6.0.0, expected 7.0.0`);
  });
});

describe('parseListPath', () => {
  it('takes one optional path', () => {
    expect(parseListPath([], 'root')?.replaceAll('\\', '/')).toBe('root/data/rare-jewels/tracked.json');
    expect(parseListPath(['other.json'], 'root')).toBe('other.json');
    expect(parseListPath(['a', 'b'], 'root')).toBeUndefined();
    expect(parseListPath(['--fix'], 'root')).toBeUndefined();
  });
});

describe('main', () => {
  it('judges the list of the repository by the Weights File of the repository', () => {
    const { directory, write } = open();
    mkdirSync(`${directory}/data/rare-jewels`, { recursive: true });
    copyFileSync(WEIGHTS_PATH, `${directory}/data/weights.json`);
    write(`${directory}/data/rare-jewels/tracked.json`, { schemaVersion: '1.0.0', archetypes, entries: [ILLEGAL] });
    const out = textSink();
    expect(main([], directory, { out, error: textSink() })).toBe(1);
    expect(out.read()).toContain('rare-jewel-mod-group');
  });

  it('prints the usage for a wrong argument', () => {
    const error = textSink();
    expect(main(['--fix'], 'root', { out: textSink(), error })).toBe(1);
    expect(error.read()).toBe('usage: pnpm rare-jewels:check [path of a list]\n');
  });
});
