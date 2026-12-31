import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import nodePath from 'node:path';

import { RareJewelTrackedFileSchema } from '@poe/contracts';
import { afterEach, describe, expect, it } from 'vitest';

import { run as runCommand } from '../deferred-issues/deferred-issues.ts';
import { CALIBRATION_CASES } from './calibration.ts';
import { tripleOf } from './candidates.ts';
import type { Scores } from './decision.ts';
import { answer, bodyFor, fakePorts, goodScores, questionKeysOf, readSeed, readSeedArchetypes, RequestSchema, type Sandbox, sandboxPool, SMALL_ARCHETYPE, textSink } from './fixture.ts';
import { curate, type CurateOptions, DEFAULT_PATHS, parseDryRun } from './jewels-curate.ts';
import { QUESTIONS } from './questions.ts';
import { MAX_INPUT_TOKENS } from './service-client.ts';

const KEY = 'sentinel-key-4711';
const [p1 = '', p2 = ''] = SMALL_ARCHETYPE.prefixStatIds;
const [s1 = '', s2 = ''] = SMALL_ARCHETYPE.suffixStatIds;
const TRIPLE = tripleOf('Ruby', [p1, p2, s1]).key;
const CALIBRATION_KEYS = new Set(CALIBRATION_CASES.map(({ triple }) => triple.key));

const { open, clear } = sandboxPool();
afterEach(clear);

type Respond = NonNullable<Parameters<typeof fakePorts>[0]>;

const PASS: Respond = (request) => answer(bodyFor(request));

async function run(sandbox: Sandbox, respond: Respond = PASS, over: Partial<CurateOptions> = {}) {
  const { ports, requests, waits } = fakePorts(respond);
  const out = textSink();
  const error = textSink();
  const code = await curate({ paths: sandbox.paths, dryRun: false, readKey: () => KEY, ports, out, error, ...over });
  return { code, requests, waits, out: out.read(), error: error.read(), hasList: existsSync(sandbox.paths.list) };
}

const readList = (sandbox: Sandbox) => RareJewelTrackedFileSchema.parse(JSON.parse(readFileSync(sandbox.paths.list, 'utf8')));

const scored = (scores: (key: string) => Scores | undefined): Respond => (request) =>
  answer(bodyFor(request, { scores: (key) => scores(key) ?? goodScores(key) }));

const BAD: Scores = { no_clash: 0.1, single_build_synergy: 0.1 };

describe('a run with the pools of the seed', () => {
  it('asks 3 calibration and 40 other batches one at a time and writes the list of the seed', async () => {
    const seed = readSeed().map((entry) => ({ ...entry, key: tripleOf(entry.className, entry.statIds).key }));
    const scores = new Map(seed.map(({ key, jevScores }) => [key, jevScores]));
    const sandbox = open(readSeedArchetypes());
    const { ports, requests } = fakePorts(scored((key) => scores.get(key)));
    let inFlight = 0;
    let most = 0;
    const http: typeof ports.http = async (request) => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      const received = await ports.http(request);
      inFlight -= 1;
      return received;
    };

    const result = await run(sandbox, PASS, { ports: { ...ports, http } });

    expect(result.error).toBe('');
    expect(result.code).toBe(0);
    expect(most).toBe(1);
    expect(requests).toHaveLength(43);
    const keys = requests.map((request) => questionKeysOf(request).filter((key) => key.endsWith('__no_clash')).map((key) => key.split('__', 1)[0] ?? ''));
    expect(keys.every((batch) => batch.length <= 100)).toBe(true);
    expect(new Set(keys.slice(0, 3).flat())).toEqual(CALIBRATION_KEYS);
    expect(keys.flat()).toHaveLength(3892);
    expect(new Set(keys.flat()).size).toBe(3892);
    const typesOf = (batch: readonly string[]) => new Set(batch.map((key) => (JSON.parse(key) as string[])[1]));
    expect(keys.every((batch) => typesOf(batch).size === 1)).toBe(true);
    expect(requests.every((request) => RequestSchema.safeParse(JSON.parse(request.body)).success)).toBe(true);

    // A-10: one full run fits the token limit, even at three characters per token.
    expect(requests.reduce((sum, { body }) => sum + body.length, 0) / 3).toBeLessThan(MAX_INPUT_TOKENS);

    const list = readList(sandbox);
    expect(new Map(list.entries.map((entry) => [tripleOf(entry.jewelType, entry.statIds).key, entry.prunedReason]))).toEqual(
      new Map(seed.map(({ key, status, statusReason }) => [key, status === 'pruned' ? statusReason : undefined])),
    );
    expect(result.out).toContain('added: 3892');
  });

  it('prints the counts of a dry run and reads no key, sends no request and writes no file', async () => {
    const sandbox = open(readSeedArchetypes());
    const before = readdirSync(sandbox.directory);
    let keyReads = 0;
    const result = await run(sandbox, PASS, {
      dryRun: true,
      readKey: () => {
        keyReads += 1;
        return KEY;
      },
    });
    expect(result).toMatchObject({ code: 0, requests: [], error: '', hasList: false });
    expect(result.out).toContain('candidates: 3892\n');
    expect(result.out).toContain('requests: 43\n');
    expect(keyReads).toBe(0);
    expect(readdirSync(sandbox.directory)).toEqual(before);
  });
});

describe('bad inputs send no request and write no list', () => {
  const failed = { code: 1, requests: [], hasList: false };

  it.each([{}, { key: '' }, { key: '  ' }])('for the key %j', async ({ key }: { key?: string }) => {
    const result = await run(open(), PASS, { readKey: () => key });
    expect(result).toMatchObject(failed);
    expect(result.error).toContain('TYPESAFE_API_KEY is not set');
  });

  it('names the archetype and the stat without a catalogue text', async () => {
    const sandbox = open();
    sandbox.write(sandbox.paths.pools, { schemaVersion: '1.0.0', archetypes: [{ ...SMALL_ARCHETYPE, prefixStatIds: [p1, 'explicit.stat_1'] }] });
    const result = await run(sandbox);
    expect(result).toMatchObject(failed);
    expect(result.error).toContain('ruby-small');
    expect(result.error).toContain('explicit.stat_1\n');
  });

  it('refuses a stat in both slots', async () => {
    const sandbox = open();
    sandbox.write(sandbox.paths.pools, { schemaVersion: '1.0.0', archetypes: [{ ...SMALL_ARCHETYPE, suffixStatIds: [p1, s1] }] });
    const result = await run(sandbox);
    expect(result).toMatchObject(failed);
    expect(result.error).toContain(p1);
  });

  it.each(['pools', 'exceptions', 'catalogue', 'weights'] as const)('names an absent %s file', async (name) => {
    const sandbox = open();
    const path = `${sandbox.directory}/absent.json`;
    const result = await run(sandbox, PASS, { paths: { ...sandbox.paths, [name]: path } });
    expect(result).toMatchObject(failed);
    expect(result.error).toContain(`${path} is absent`);
  });

  it.each([
    ['in both lists', { active: [TRIPLE], pruned: [{ key: TRIPLE, prunedReason: 'x' }] }, TRIPLE],
    ['of no candidate', { active: ['["nothing"]'], pruned: [] }, '["nothing"]'],
  ])('names an exception key %s', async (_name, exceptions, key) => {
    const sandbox = open();
    sandbox.write(sandbox.paths.exceptions, exceptions);
    const result = await run(sandbox);
    expect(result).toMatchObject(failed);
    expect(result.error).toContain(key);
  });

  it('names the calibration case and the stat without a catalogue text', async () => {
    const sandbox = open();
    const catalogue = readFileSync(sandbox.paths.catalogue, 'utf8');
    const [missing = ''] = CALIBRATION_CASES[0]?.triple.statIds ?? [];
    sandbox.write(sandbox.paths.catalogue, JSON.parse(catalogue.replace(missing, 'explicit.stat_0')));
    const result = await run(sandbox);
    expect(result).toMatchObject(failed);
    expect(result.error).toContain(`calibration case ${CALIBRATION_CASES[0]?.id ?? ''}`);
    expect(result.error).toContain(missing);
  });

  it('refuses a committed list that it cannot read, and leaves it', async () => {
    const sandbox = open();
    mkdirSync(nodePath.dirname(sandbox.paths.list));
    sandbox.write(sandbox.paths.list, { schemaVersion: '1.0.0' });
    const before = readFileSync(sandbox.paths.list, 'utf8');
    const result = await run(sandbox);
    expect(result).toMatchObject({ code: 1, requests: [] });
    expect(result.error).toContain(sandbox.paths.list);
    expect(readFileSync(sandbox.paths.list, 'utf8')).toBe(before);
  });

  it('refuses a corrupt checkpoint', async () => {
    const sandbox = open();
    sandbox.write(sandbox.paths.checkpoint, []);
    const result = await run(sandbox);
    expect(result).toMatchObject(failed);
    expect(result.error).toContain(sandbox.paths.checkpoint);
  });
});

describe('the list and its difference', () => {
  it('gives a forced triple the reason of the exception, over a promotion', async () => {
    const sandbox = open();
    const borderline = scored((key) => (key === TRIPLE ? { no_clash: 0.99, single_build_synergy: 0.6 } : undefined));
    await run(sandbox, borderline);
    expect(readList(sandbox).entries.map(({ status }) => status)).toEqual(Array.from({ length: 4 }, () => 'active'));

    sandbox.write(sandbox.paths.exceptions, { active: [], pruned: [{ key: TRIPLE, prunedReason: 'nobody buys it' }] });
    expect(await run(sandbox)).toMatchObject({ code: 0, requests: [] });
    const reasons = readList(sandbox).entries.map((entry) => [tripleOf(entry.jewelType, entry.statIds).key, entry.prunedReason]);
    expect(reasons).toHaveLength(4);
    expect(reasons.filter(([, reason]) => reason !== undefined)).toEqual([[TRIPLE, 'nobody buys it']]);
  });

  it('prints added, removed and changed keys against the committed list', async () => {
    const sandbox = open();
    const first = await run(sandbox);
    expect(first.out).toContain('added: 4\n');

    const other = 'explicit.stat_4095671657';
    sandbox.write(sandbox.paths.pools, { schemaVersion: '1.0.0', archetypes: [{ ...SMALL_ARCHETYPE, suffixStatIds: [s1, other] }] });
    sandbox.write(sandbox.paths.exceptions, { active: [], pruned: [{ key: TRIPLE, prunedReason: 'by hand' }] });
    const { out } = await run(sandbox);

    const added = [[p1, p2, other], [p1, s1, other], [p2, s1, other]] as const;
    const removed = [[p1, p2, s2], [p1, s1, s2], [p2, s1, s2]] as const;
    expect(out).toContain('added: 3\n');
    expect(out).toContain('removed: 3\n');
    expect(out).toContain('changed: 1\n');
    expect(added.every((stats) => out.includes(`+ ${tripleOf('Ruby', stats).key}`))).toBe(true);
    expect(removed.every((stats) => out.includes(`- ${tripleOf('Ruby', stats).key}`))).toBe(true);
    expect(out).toContain(`~ ${TRIPLE} 2P+1S active [ruby-small] -> 2P+1S pruned (by hand) [ruby-small]`);
  });
});

describe('a failed answer writes no list', () => {
  it.each([
    ['a missing answer', (request: Parameters<typeof bodyFor>[0]) => answer({ ...bodyFor(request), answers: {} }), 'missing'],
    ['a noul of 1.2', (request: Parameters<typeof bodyFor>[0]) => answer(bodyFor(request, { scores: () => ({ no_clash: 1.2, single_build_synergy: 0 }) })), 'malformed'],
    ['HTTP 400', () => answer({}, 400), 'HTTP 400'],
  ])('for %s', async (_name, respond, message) => {
    const result = await run(open(), respond);
    expect(result).toMatchObject({ code: 1, hasList: false });
    expect(result.requests).toHaveLength(1);
    expect(result.error).toContain(message);
  });
});

const keysOf = (requests: Awaited<ReturnType<typeof run>>['requests']) => requests.flatMap((request) => questionKeysOf(request));

describe('limits and resume', () => {
  it('stops at the token limit, keeps the checkpoint, then repeats no request', async () => {
    const sandbox = open();
    const stopped = await run(sandbox, (request, count) => answer(bodyFor(request, { inputTokens: count === 3 ? 1_799_980 : 10 })));
    expect(stopped).toMatchObject({ code: 1, hasList: false });
    expect(stopped.requests).toHaveLength(3);
    expect(stopped.error).toContain('1800000 input tokens');
    expect(existsSync(sandbox.paths.checkpoint)).toBe(true);

    const planned = await run(sandbox, PASS, { dryRun: true });
    expect(planned).toMatchObject({ code: 0, requests: [] });
    expect(planned.out).toContain('requests: 1\n');

    const resumed = await run(sandbox);
    expect(resumed).toMatchObject({ code: 0, hasList: true });
    expect(resumed.requests).toHaveLength(1);
    expect(keysOf(resumed.requests).filter((key) => keysOf(stopped.requests).includes(key))).toEqual([]);

    const changed = await run(sandbox, PASS, { questions: { ...QUESTIONS, no_clash: { ...QUESTIONS.no_clash, question: 'Another question?' } } });
    expect(changed.code).toBe(0);
    expect(keysOf(changed.requests)).toEqual([...keysOf(stopped.requests), ...keysOf(resumed.requests)]);
  });

  it('counts each attempt, so a retry never passes the request limit', async () => {
    // 43 requests at three attempts each pass 100 in the middle of a retry.
    const sandbox = open(readSeedArchetypes());
    const result = await run(sandbox, (request, count) => (count % 3 === 0 ? answer(bodyFor(request)) : answer({}, 503)));
    expect(result).toMatchObject({ code: 1, hasList: false });
    expect(result.requests).toHaveLength(100);
    expect(result.error).toContain('100 requests');
    expect(existsSync(sandbox.paths.checkpoint)).toBe(true);
  });

  it('has the answers of each finished request on disk before the next request', async () => {
    const sandbox = open();
    const saved: number[] = [];
    await run(sandbox, (request) => {
      const { checkpoint } = sandbox.paths;
      const file = existsSync(checkpoint) ? (JSON.parse(readFileSync(checkpoint, 'utf8')) as { answers: object }) : { answers: {} };
      saved.push(Object.keys(file.answers).length);
      return answer(bodyFor(request));
    });
    expect(saved).toEqual([0, 8, 16, 25]);
  });

  it('leaves the default checkpoint out of git', () => {
    const { checkpoint } = DEFAULT_PATHS;
    for (const path of [checkpoint, `${checkpoint}.tmp`]) {
      expect(runCommand('git', ['-C', import.meta.dirname, 'check-ignore', path]).status).toBe(0);
    }
  });
});

const firstCase = (kind: string) => CALIBRATION_CASES.find(({ expected }) => expected === kind);

describe('the quality gate', () => {
  it.each(['active', 'pruned'])('stops before any other triple when an %s case is wrong', async (kind) => {
    const wrong = firstCase(kind);
    const opposite = kind === 'active' ? BAD : { no_clash: 1, single_build_synergy: 1 };
    const sandbox = open();
    const result = await run(sandbox, scored((key) => (key === wrong?.triple.key ? opposite : undefined)));
    expect(result).toMatchObject({ code: 1, hasList: false });
    expect(result.requests).toHaveLength(3);
    expect(result.error).toContain(wrong?.id);

    const again = await run(sandbox);
    expect(again).toMatchObject({ code: 1, requests: [], hasList: false });
    expect(again.error).toContain(wrong?.id);
  });

  it.each([0, 1])('prints the edge cases and continues when they score %d', async (score) => {
    const edges = new Map(CALIBRATION_CASES.filter(({ expected }) => expected === 'edge').map(({ id, triple }) => [triple.key, id]));
    const result = await run(open(), scored((key) => (edges.has(key) ? { no_clash: score, single_build_synergy: score } : undefined)));
    expect(result).toMatchObject({ code: 0, hasList: true });
    expect(edges.values().every((id) => result.out.includes(id))).toBe(true);
  });
});

const throwWithKey = () => {
  throw new TypeError(`Headers.append: "Bearer ${KEY}" is an invalid header value`, { cause: { code: KEY, message: KEY } });
};

describe('the API key', () => {
  it.each([
    ['success', (request: Parameters<typeof bodyFor>[0]) => answer({ ...bodyFor(request), note: KEY }), 0],
    ['another model', (request: Parameters<typeof bodyFor>[0]) => answer({ ...bodyFor(request), model: KEY }), 1],
    ['an HTTP error', () => answer({ detail: KEY }, 401), 1],
    ['a retried error', () => answer({ detail: KEY }, 503, KEY), 1],
    ['a malformed answer', () => answer({ model: KEY, answers: { [KEY]: KEY }, usage: { input_tokens: 1, output_tokens: 1 } }), 1],
    ['a thrown error', throwWithKey, 1],
  ])('is in no output and no file after %s', async (_name, respond, code) => {
    const sandbox = open();
    const result = await run(sandbox, respond);
    expect(result.code).toBe(code);
    expect(result.requests[0]?.headers.Authorization).toBe(`Bearer ${KEY}`);
    const files = readdirSync(sandbox.directory, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    const texts = files.map((entry) => readFileSync(`${entry.parentPath}/${entry.name}`, 'utf8'));
    expect([result.out, result.error, ...texts].filter((text) => text.includes(KEY))).toEqual([]);
  });
});

describe('parseDryRun', () => {
  it('reads the flag and refuses anything else', () => {
    expect(parseDryRun([])).toBe(false);
    expect(parseDryRun(['--dry-run'])).toBe(true);
    expect(parseDryRun(['--dryrun'])).toBeUndefined();
    expect(parseDryRun(['dry-run'])).toBeUndefined();
  });
});
