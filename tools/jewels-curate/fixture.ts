import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import { WeightsFileSchema } from '@poe/contracts';
import type { RareJewelArchetype, WeightsFile } from '@poe/contracts';
import { z } from 'zod';

import { CALIBRATION_CASES, type CalibrationCase } from './calibration.ts';
import type { Scores } from './decision.ts';
import type { CuratePaths } from './inputs.ts';
import { curate, type CurateOptions } from './jewels-curate.ts';
import type { HttpAnswer, HttpRequest, ServicePorts } from './service-client.ts';

/** The approved seed as an oracle, and a sandbox for a whole run. No test reads `data/` or writes outside a temporary directory. */

const REPO_ROOT = nodePath.join(import.meta.dirname, '../..');
const SEED = nodePath.join(REPO_ROOT, 'docs/initiative-rare-jewels/seed');

export const POOLS_PATH = nodePath.join(import.meta.dirname, 'pools.json');
export const EXCEPTIONS_PATH = nodePath.join(import.meta.dirname, 'exceptions.json');
export const WEIGHTS_PATH = nodePath.join(REPO_ROOT, 'test/fixtures/jewel-weights.json');

export function readData(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const text = z.string();
const probability = z.number();
const ModifierTextSchema = z.object({ statId: text, text });

const SeedEntrySchema = z.object({
  className: z.enum(['Ruby', 'Emerald', 'Sapphire']),
  statIds: z.tuple([text, text, text]),
  modTexts: z.array(ModifierTextSchema),
  archetypeTags: z.array(text),
  jevScores: z.object({ no_clash: probability, single_build_synergy: probability }),
  status: z.enum(['active', 'pruned']),
  statusReason: text,
});

const SeedArchetypeSchema = z.object({ id: text, name: text, builds: text, prefixes: z.array(text), suffixes: z.array(text) });
const SeedSchema = z.object({
  archetypes: z.record(SeedEntrySchema.shape.className, z.array(SeedArchetypeSchema)),
  entries: z.array(SeedEntrySchema),
});

export type SeedEntry = z.infer<typeof SeedEntrySchema>;

const parseSeed = () => SeedSchema.parse(readData(nodePath.join(SEED, 'curated-jewel-pools-final.json')));

export const readSeed = (): SeedEntry[] => parseSeed().entries;

/** The oracle tests use these, not `pools.json`, so that a later pool edit does not break them. */
export const readSeedArchetypes = (): RareJewelArchetype[] => {
  const { archetypes } = parseSeed();
  return (['Ruby', 'Emerald', 'Sapphire'] as const).flatMap((jewelType) =>
    archetypes[jewelType].map(({ id, name, builds, prefixes, suffixes }) => ({ id, name, jewelType, summary: builds, prefixStatIds: prefixes, suffixStatIds: suffixes })),
  );
};

export const readSeedReport = (): string => readFileSync(nodePath.join(SEED, 'jev-curation-report.md'), 'utf8');

export const readJewelWeights = (): WeightsFile => WeightsFileSchema.parse(readData(WEIGHTS_PATH));

/** Two prefixes and two suffixes: four triples, none of them a calibration case. */
export const SMALL_ARCHETYPE: RareJewelArchetype = {
  id: 'ruby-small',
  name: 'Small',
  jewelType: 'Ruby',
  summary: 'One melee build',
  prefixStatIds: ['explicit.stat_2843214518', 'explicit.stat_1002362373'],
  suffixStatIds: ['explicit.stat_2112395885', 'explicit.stat_44972811'],
};

/** The seed's modifier texts, and a stand-in for a stat that only a later calibration case has. */
export function readTexts(cases: readonly CalibrationCase[] = CALIBRATION_CASES): Map<string, string> {
  return new Map([
    ...cases.flatMap(({ triple }) => triple.statIds.map((statId) => [statId, `text of ${statId}`] as const)),
    ...readSeed().flatMap(({ modTexts }) => modTexts.map((modifier) => [modifier.statId, modifier.text] as const)),
  ]);
}

/** The form of `data/catalogue/stats.json`. */
const catalogueOf = (texts: ReadonlyMap<string, string>): unknown => ({
  schemaVersion: '1.0.0',
  result: [{ id: 'explicit', label: 'Explicit', entries: [...texts].map(([id, value]) => ({ id, text: value })) }],
});

export interface Sandbox {
  readonly directory: string;
  readonly paths: CuratePaths;
  readonly write: (path: string, data: unknown) => void;
  readonly remove: () => void;
}

function writeData(path: string, data: unknown): void {
  writeFileSync(path, JSON.stringify(data));
}

/** Real weights and texts. The list directory does not exist yet. */
function createSandbox(archetypes: readonly RareJewelArchetype[]): Sandbox {
  const directory = mkdtempSync(nodePath.join(tmpdir(), 'jewels-curate-'));
  const at = (name: string): string => nodePath.join(directory, name);
  const paths: CuratePaths = {
    pools: at('pools.json'),
    exceptions: at('exceptions.json'),
    catalogue: at('stats.json'),
    weights: WEIGHTS_PATH,
    list: at('rare-jewels/tracked.json'),
    checkpoint: at('checkpoint.json'),
    lock: at('run.lock'),
  };
  writeData(paths.pools, { schemaVersion: '1.0.0', archetypes });
  writeData(paths.exceptions, { active: [], pruned: [] });
  writeData(paths.catalogue, catalogueOf(readTexts()));
  return {
    directory,
    paths,
    write: writeData,
    remove: () => {
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

/** Opens sandboxes and removes them all at once, for an `afterEach`. */
export function sandboxPool() {
  const opened: Sandbox[] = [];
  return {
    open: (archetypes: readonly RareJewelArchetype[] = [SMALL_ARCHETYPE]): Sandbox => {
      const sandbox = createSandbox(archetypes);
      opened.push(sandbox);
      return sandbox;
    },
    clear: () => {
      for (const sandbox of opened.splice(0)) {
        sandbox.remove();
      }
    },
  };
}

export function textSink() {
  const chunks: string[] = [];
  return {
    write: (chunk: string) => {
      chunks.push(chunk);
    },
    read: () => chunks.join(''),
  };
}

const ArchetypeStateSchema = z.strictObject({ name: text, builds: text });
const InstructionsSchema = z.strictObject({ question: text, modifiers: z.array(text) });
const CriteriaSchema = z.strictObject({ true: text, false: text });
const NoulSchema = z.strictObject({ type: z.literal('noul'), instructions: InstructionsSchema, criteria: CriteriaSchema });
const StateSchema = z.strictObject({ active_1_0_archetypes: z.array(ArchetypeStateSchema), poe2_mechanical_rules: z.array(text) });

/** The request form of AD-52. */
export const RequestSchema = z.strictObject({ model: text, state: StateSchema, questions: z.record(text, NoulSchema) });

export const questionKeysOf = (request: HttpRequest): string[] => Object.keys(RequestSchema.parse(JSON.parse(request.body)).questions);

export type ScoreSource = (tripleKey: string) => Scores;

const EXPECTED = new Map(CALIBRATION_CASES.map(({ expected, triple }) => [triple.key, expected]));

/** Passes the quality gate, and makes every other triple active. */
export const goodScores: ScoreSource = (key) =>
  EXPECTED.get(key) === 'pruned' ? { no_clash: 0.1, single_build_synergy: 0.01 } : { no_clash: 0.99, single_build_synergy: 0.98 };

export interface BodyOptions {
  readonly scores?: ScoreSource;
  readonly inputTokens?: number;
}

/** The body that the service sends for a request. */
export function bodyFor(request: HttpRequest, { scores = goodScores, inputTokens = 10 }: BodyOptions = {}) {
  const answers = Object.fromEntries(
    questionKeysOf(request).map((questionKey) => {
      const [tripleKey = '', id = ''] = questionKey.split('__', 2);
      const { no_clash, single_build_synergy } = scores(tripleKey);
      return [questionKey, { type: 'noul', noul: id === 'no_clash' ? no_clash : single_build_synergy }];
    }),
  );
  return { model: 'jev-1.16.0', answers, usage: { input_tokens: inputTokens, output_tokens: 1 } };
}

export const answer = (body: unknown, status = 200, retryAfter?: string): HttpAnswer => ({
  status,
  retryAfter,
  json: () => Promise.resolve(body),
});

export const NOW = new Date('2026-12-31T12:00:00.000Z');

/** Records each request and each wait. `respond` gets the request and its number, from 1. */
export function fakePorts(respond: (request: HttpRequest, count: number) => HttpAnswer = (request) => answer(bodyFor(request))) {
  const requests: HttpRequest[] = [];
  const waits: number[] = [];
  const ports: Pick<ServicePorts, 'http' | 'sleep' | 'now'> = {
    http: async (request) => {
      requests.push(request);
      await Promise.resolve();
      return respond(request, requests.length);
    },
    sleep: async (ms) => {
      waits.push(ms);
      await Promise.resolve();
    },
    now: () => NOW,
  };
  return { ports, requests, waits };
}

export type Respond = NonNullable<Parameters<typeof fakePorts>[0]>;

export const KEY = 'sentinel-key-4711';

export const PASS: Respond = (request) => answer(bodyFor(request));

export const noCommittedList = () => ({ ok: true, value: undefined }) as const;

/** A whole run in a sandbox. `HEAD` has no list unless `over` gives one. */
export async function runCurate(sandbox: Sandbox, respond: Respond = PASS, over: Partial<CurateOptions> = {}) {
  const { ports, requests, waits } = fakePorts(respond);
  const out = textSink();
  const error = textSink();
  const code = await curate({ paths: sandbox.paths, dryRun: false, readCommitted: noCommittedList, readKey: () => KEY, ports, out, error, ...over });
  return { code, requests, waits, out: out.read(), error: error.read(), hasList: existsSync(sandbox.paths.list) };
}

export const scored = (scores: (key: string) => Scores | undefined): Respond => (request) =>
  answer(bodyFor(request, { scores: (key) => scores(key) ?? goodScores(key) }));

/** The triple keys of a request, in its order. */
export const triplesOf = (request: HttpRequest): string[] => [...new Set(questionKeysOf(request).map((key) => key.split('__', 1)[0] ?? ''))];
