import { existsSync } from 'node:fs';
import nodePath from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { isInvokedDirectly } from '../entry-guard/is-invoked-directly.ts';
import { readText, writeAtomically } from '../json-files/json-files.ts';
import { readAtHead } from '../json-files/read-at-head.ts';
import type { Output, Result } from '../json-files/result.ts';
import { judgeCalibration } from './calibration.ts';
import { applyExceptions, decide } from './decision.ts';
import { type CommittedReader, type CurateInputs, type CuratePaths, prepare } from './inputs.ts';
import { QUESTIONS, type QuestionTexts } from './questions.ts';
import { takeLock } from './run-lock.ts';
import { askBatches, type Batch, batchesOf, storedScores } from './scoring.ts';
import { bodyOf, createService, describeThrown, fetchPort, MAX_INPUT_TOKENS, MAX_REQUESTS, type Service, type ServicePorts } from './service-client.ts';
import { buildList, describeDifference, isSameList, serialiseList } from './tracked-list.ts';

/** `pnpm jewels:curate`: makes a new list of jewel triples from the pools (AD-52). Offline curation only (INV-17). */

const PROGRAM = 'jewels:curate';
const USAGE = `usage: pnpm ${PROGRAM} [--dry-run]\n`;
const KEY_NAME = 'TYPESAFE_API_KEY';

export interface CurateOptions {
  readonly paths: CuratePaths;
  readonly dryRun: boolean;
  readonly readCommitted: CommittedReader;
  /** Called once, and only for a live run. */
  readonly readKey: () => string | undefined;
  readonly ports: Pick<ServicePorts, 'http' | 'sleep' | 'now'>;
  readonly out: Output;
  readonly error: Output;
  readonly questions?: QuestionTexts;
}

interface PendingBatches {
  readonly calibration: readonly Batch[];
  readonly others: readonly Batch[];
}

function pendingBatches({ calibration, others, checkpoint }: CurateInputs): PendingBatches {
  const pending = (asks: CurateInputs['others']): Batch[] => batchesOf(asks.filter((ask) => checkpoint.find(ask) === undefined));
  return { calibration: pending(calibration), others: pending(others) };
}

/** Low on purpose: the tokenizer of the service is not known, and a low number gives a high estimate. */
const CHARACTERS_PER_TOKEN = 3;

function describePlan({ candidates, dropped, unvalidated }: CurateInputs, { calibration, others }: PendingBatches): string {
  const batches = [...calibration, ...others];
  const characters = batches.reduce((sum, batch) => sum + bodyOf(batch).length, 0);
  return [
    `candidates: ${String(candidates.length)}`,
    ...[...dropped].map(([check, count]) => `dropped by ${check}: ${String(count)}`),
    `not judged by the Weights File: ${String(unvalidated)}`,
    `requests: ${String(batches.length)}`,
    `size: ${String(characters)} characters, about ${String(Math.ceil(characters / CHARACTERS_PER_TOKEN))} input tokens at ${String(CHARACTERS_PER_TOKEN)} characters per token`,
    `limits of one run: ${String(MAX_REQUESTS)} requests, where each retry counts, and ${String(MAX_INPUT_TOKENS)} input tokens`,
    '',
  ].join('\n');
}

const describeGateFailure = (wrong: readonly string[]): string =>
  [
    'the quality gate failed:',
    ...wrong,
    'Does each case still describe a real build?',
    '- No: retire the case with a reason in tools/jewels-curate/calibration.ts.',
    '- Yes: correct the rules or criteria in tools/jewels-curate/questions.ts, or the summaries in pools.json.',
    'The answers are stored, so a run without a change fails the same way and sends no request.',
  ].join('\n');

/** Calibration first: a wrong gating case stops the run before any other triple costs a request. */
async function askAll(inputs: CurateInputs, batches: PendingBatches, service: Service, out: Output): Promise<Result<undefined>> {
  const { calibration, checkpoint } = inputs;
  const calibrated = await askBatches(batches.calibration, { service, checkpoint });
  if (!calibrated.ok) {
    return calibrated;
  }
  const { edges, wrong } = judgeCalibration(storedScores(calibration, checkpoint));
  out.write(`edge cases, not gating:\n${edges.join('\n')}\n`);
  return wrong.length === 0
    ? askBatches(batches.others, { service, checkpoint })
    : { ok: false, error: describeGateFailure(wrong) };
}

/** Prints what the write will change first, so that no approved entry is lost unseen (AD-52, *Output*). */
async function finish(inputs: CurateInputs, path: string, out: Output): Promise<Result<undefined>> {
  const { archetypes, candidates, exceptions, committed, onDisk, checkpoint, calibration, others } = inputs;
  const scoresOf = storedScores([...calibration, ...others], checkpoint);
  const scores = new Map(candidates.map((candidate) => [candidate.key, scoresOf(candidate)]));
  const list = buildList(archetypes, candidates, applyExceptions(decide(archetypes, scores), exceptions));
  out.write(`difference to the committed list:\n${describeDifference(committed, list)}`);
  if (onDisk.file !== undefined && !isSameList(onDisk.file, committed)) {
    out.write(`${path} has uncommitted changes, which this run replaces. Difference to that file:\n${describeDifference(onDisk.file, list)}`);
  }
  const now = readText(path);
  if (!now.ok) {
    return now;
  }
  if (now.value !== onDisk.text) {
    return { ok: false, error: `${path} changed during the run, so it is not replaced. The answers are stored: run the command again` };
  }
  const written = await writeAtomically(path, serialiseList(list));
  if (written.ok) {
    const active = list.entries.filter(({ status }) => status === 'active').length;
    out.write(`wrote ${path}: ${String(active)} active, ${String(list.entries.length - active)} pruned\n`);
  }
  return written;
}

async function runUnlocked(options: CurateOptions, notify: (message: string) => void): Promise<Result<undefined>> {
  const { paths, ports, out } = options;
  const inputs = prepare(paths, options.questions ?? QUESTIONS, options.readCommitted);
  if (!inputs.ok) {
    return inputs;
  }
  const batches = pendingBatches(inputs.value);
  out.write(describePlan(inputs.value, batches));
  if (options.dryRun) {
    return { ok: true, value: undefined };
  }
  const key = options.readKey()?.trim() ?? '';
  if (key === '') {
    return { ok: false, error: `${KEY_NAME} is not set` };
  }
  const service = createService(key, { ...ports, notify });
  const asked = await askAll(inputs.value, batches, service, out);
  const { requests, inputTokens } = service.spent();
  out.write(`spent: ${String(requests)} requests, ${String(inputTokens)} input tokens\n`);
  return asked.ok ? finish(inputs.value, paths.list, out) : asked;
}

/** The lock comes before the checkpoint is read, so a run never works from answers that another run extends. */
async function runLocked(options: CurateOptions, notify: (message: string) => void): Promise<Result<undefined>> {
  const lock = takeLock(options.paths.lock);
  if (!lock.ok) {
    return lock;
  }
  try {
    return await runUnlocked(options, notify);
  } finally {
    lock.value();
  }
}

export async function curate(options: CurateOptions): Promise<number> {
  const notify = (message: string): void => {
    options.error.write(`${PROGRAM}: ${message}\n`);
  };
  const finished = await (options.dryRun ? runUnlocked : runLocked)(options, notify);
  if (!finished.ok) {
    notify(finished.error);
  }
  return finished.ok ? 0 : 1;
}

const REPO_ROOT = nodePath.resolve(import.meta.dirname, '../..');

const LIST_PATH = 'data/rare-jewels/tracked.json';

export const DEFAULT_PATHS: CuratePaths = {
  pools: nodePath.join(import.meta.dirname, 'pools.json'),
  exceptions: nodePath.join(import.meta.dirname, 'exceptions.json'),
  catalogue: nodePath.join(REPO_ROOT, 'data/catalogue/stats.json'),
  weights: nodePath.join(REPO_ROOT, 'data/weights.json'),
  list: nodePath.join(REPO_ROOT, LIST_PATH),
  checkpoint: nodePath.join(import.meta.dirname, '.checkpoint.json'),
  lock: nodePath.join(import.meta.dirname, '.run.lock'),
};

function readKeyFromEnvironment(): string | undefined {
  const environmentFile = nodePath.join(REPO_ROOT, '.env');
  if (existsSync(environmentFile)) {
    process.loadEnvFile(environmentFile);
  }
  return process.env[KEY_NAME];
}

/** `undefined` on a usage error. */
export function parseDryRun(argv: readonly string[]): boolean | undefined {
  try {
    const { values } = parseArgs({ args: [...argv], options: { 'dry-run': { type: 'boolean', default: false } }, strict: true });
    return values['dry-run'];
  } catch {
    return undefined;
  }
}

/** The command without its real key, network and files, which the entry point below gives. */
export async function main(argv: readonly string[], options: Omit<CurateOptions, 'dryRun'>): Promise<number> {
  const dryRun = parseDryRun(argv);
  if (dryRun === undefined) {
    options.error.write(USAGE);
    return 1;
  }
  return curate({ ...options, dryRun });
}

if (isInvokedDirectly(import.meta.url)) {
  // `process.exitCode`, not `process.exit(1)`: an immediate exit truncates a piped write.
  try {
    process.exitCode = await main(process.argv.slice(2), {
      paths: DEFAULT_PATHS,
      readCommitted: () => readAtHead(REPO_ROOT, LIST_PATH),
      readKey: readKeyFromEnvironment,
      ports: {
        http: fetchPort,
        sleep: async (ms) => {
          await sleep(ms);
        },
        now: () => new Date(),
      },
      out: process.stdout,
      error: process.stderr,
    });
  } catch (error) {
    // The name only: a runtime message can quote the API key.
    process.stderr.write(`${PROGRAM}: ${describeThrown(error)}\n`);
    process.exitCode = 1;
  }
}
