import { readdirSync, readFileSync } from 'node:fs';

import { compareByCodeUnit, RareJewelTrackedFileSchema } from '@poe/contracts';
import { afterEach, describe, expect, it } from 'vitest';

import { CALIBRATION_CASES } from './calibration.ts';
import { tripleOf } from './candidates.ts';
import { fakePorts, KEY, PASS, readSeed, readSeedArchetypes, readTexts, RequestSchema, runCurate, sandboxPool, scored, triplesOf } from './fixture.ts';
import { MAX_INPUT_TOKENS } from './service-client.ts';

/** Whole runs with the pools and the scores of the approved seed. */

const { open, clear } = sandboxPool();
afterEach(clear);

const seed = readSeed().map((entry) => ({ ...entry, key: tripleOf(entry.className, entry.statIds).key }));
const seedByKey = new Map(seed.map((entry) => [entry.key, entry]));
const archetypes = readSeedArchetypes();
const CALIBRATION_KEYS = new Set(CALIBRATION_CASES.map(({ triple }) => triple.key));

const typeOf = (key: string): string => (JSON.parse(key) as string[])[1] ?? '';

const batchesOf = (keys: readonly string[]): number =>
  Map.groupBy(keys, (key) => typeOf(key))
    .values()
    .reduce((sum, group) => sum + Math.ceil(group.length / 100), 0);

const statIdsOf = (key: string): string[] => (JSON.parse(key) as string[]).filter((part) => part.startsWith('explicit.'));

/** A later calibration case can be outside the seed. */
const ASKED = new Set([...CALIBRATION_KEYS, ...seedByKey.keys()]);
const CALIBRATION_BATCHES = batchesOf([...CALIBRATION_KEYS]);
/** From the cases, so that a new or retired case changes no expectation here. */
const BATCHES = CALIBRATION_BATCHES + batchesOf([...ASKED].filter((key) => !CALIBRATION_KEYS.has(key)));

const stateBuilds = (jewelType: string | undefined) =>
  archetypes.filter((archetype) => archetype.jewelType === jewelType).map(({ name, summary }) => ({ name, builds: summary }));

describe('a run with the pools of the seed', () => {
  it('asks the calibration cases first, one batch at a time, and writes the list of the seed', async () => {
    const sandbox = open(archetypes);
    const { ports, requests } = fakePorts(scored((key) => seedByKey.get(key)?.jevScores));
    let inFlight = 0;
    let most = 0;
    const http: typeof ports.http = async (request) => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      const received = await ports.http(request);
      inFlight -= 1;
      return received;
    };

    const result = await runCurate(sandbox, PASS, { ports: { ...ports, http } });

    expect(result.error).toBe('');
    expect(result.code).toBe(0);
    expect(most).toBe(1);
    expect(requests).toHaveLength(BATCHES);
    const keys = requests.map((request) => triplesOf(request));
    expect(keys.every((batch) => batch.length <= 100)).toBe(true);
    expect(new Set(keys.slice(0, CALIBRATION_BATCHES).flat())).toEqual(CALIBRATION_KEYS);
    expect(keys.flat()).toHaveLength(ASKED.size);
    expect(new Set(keys.flat())).toEqual(ASKED);

    // A-10: one full run fits the token limit, even at three characters per token.
    expect(requests.reduce((sum, { body }) => sum + body.length, 0) / 3).toBeLessThan(MAX_INPUT_TOKENS);

    const text = readFileSync(sandbox.paths.list, 'utf8');
    const written = RareJewelTrackedFileSchema.parse(JSON.parse(text)).entries.map((entry) => ({ ...entry, key: tripleOf(entry.jewelType, entry.statIds).key }));
    expect(new Map(written.map(({ key, prunedReason }) => [key, prunedReason]))).toEqual(
      new Map(seed.map(({ key, status, statusReason }) => [key, status === 'pruned' ? statusReason : undefined])),
    );
    expect(written.map(({ key }) => key)).toEqual(seed.map(({ key }) => key).toSorted(compareByCodeUnit));
    expect(result.out).toContain('added: 3892');

    const again = await runCurate(sandbox, PASS, { readCommitted: () => ({ ok: true, value: text }) });
    expect(again).toMatchObject({ code: 0, requests: [] });
    expect(again.out).toContain('added: 0\nremoved: 0\nchanged: 0\narchetypes added, removed or changed: 0\nwrote ');
  });

  it('sends the builds of the jewel type and the modifier texts of each triple', async () => {
    const { requests } = await runCurate(open(archetypes));
    expect(requests).toHaveLength(BATCHES);
    const texts = readTexts();
    for (const request of requests) {
      const { state, questions } = RequestSchema.parse(JSON.parse(request.body));
      const types = new Set(triplesOf(request).map((key) => typeOf(key)));
      expect(types.size).toBe(1);
      expect(state.active_1_0_archetypes).toEqual(stateBuilds([...types][0]));
      const sent = Object.entries(questions).map(([key, { instructions }]) => [key, instructions.modifiers.toSorted(compareByCodeUnit)]);
      const expected = Object.keys(questions).map((key) => [key, statIdsOf(key.split('__', 1)[0] ?? '').map((statId) => texts.get(statId) ?? '').toSorted(compareByCodeUnit)]);
      expect(sent).toEqual(expected);
    }
  });

  it('prints the plan of a dry run and reads no key, sends no request and writes no file', async () => {
    const sandbox = open(archetypes);
    const before = readdirSync(sandbox.directory);
    let keyReads = 0;
    const result = await runCurate(sandbox, PASS, {
      dryRun: true,
      readKey: () => {
        keyReads += 1;
        return KEY;
      },
    });
    expect(result).toMatchObject({ code: 0, requests: [], error: '', hasList: false });
    expect(result.out).toContain('candidates: 3892\n');
    expect(result.out).toContain('dropped by rare-jewel-mod-group: 5\n');
    expect(result.out).toContain(`requests: ${String(BATCHES)}\n`);
    expect(result.out).toMatch(/size: \d{7} characters, about \d{7} input tokens at 3 characters per token\n/);
    expect(result.out).toContain('limits of one run: 100 requests, where each retry counts, and 1800000 input tokens\n');
    expect(keyReads).toBe(0);
    expect(readdirSync(sandbox.directory)).toEqual(before);
  });
});
