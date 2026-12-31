import { existsSync } from 'node:fs';
import nodePath from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { isInvokedDirectly } from '../entry-guard/is-invoked-directly.ts';
import { judgeCalibration } from './calibration.ts';
import { applyExceptions, decide } from './decision.ts';
import { writeAtomically } from './input-files.ts';
import { type CurateInputs, type CuratePaths, prepare } from './inputs.ts';
import { QUESTIONS, type QuestionTexts } from './questions.ts';
import type { Output, Result } from './result.ts';
import { askBatches, type Batch, batchesOf, storedScores } from './scoring.ts';
import { createService, describeThrown, fetchPort, type Service, type ServicePorts } from './service-client.ts';
import { buildList, describeDifference, serialiseList } from './tracked-list.ts';

/** `pnpm jewels:curate`: makes a new list of jewel triples from the pools (AD-52). Offline curation only (INV-17). */

const PROGRAM = 'jewels:curate';
const USAGE = `usage: pnpm ${PROGRAM} [--dry-run]\n`;
const KEY_NAME = 'TYPESAFE_API_KEY';

export interface CurateOptions {
  readonly paths: CuratePaths;
  readonly dryRun: boolean;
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

function describePlan({ candidates, dropped, unvalidated }: CurateInputs, { calibration, others }: PendingBatches): string {
  const illegal = [...dropped].map(([check, count]) => `dropped by ${check}: ${String(count)}\n`).join('');
  return `candidates: ${String(candidates.length)}\n${illegal}not judged by the Weights File: ${String(unvalidated)}\nrequests: ${String(calibration.length + others.length)}\n`;
}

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
    : { ok: false, error: `the quality gate failed:\n${wrong.join('\n')}\nthese answers are stored: a new run fails the same way until the model, the state or a question changes` };
}

function finish(inputs: CurateInputs, path: string, out: Output): Result<undefined> {
  const { archetypes, candidates, exceptions, committed, checkpoint, calibration, others } = inputs;
  const scoresOf = storedScores([...calibration, ...others], checkpoint);
  const scores = new Map(candidates.map((candidate) => [candidate.key, scoresOf(candidate)]));
  const list = buildList(archetypes, candidates, applyExceptions(decide(archetypes, scores), exceptions));
  const written = writeAtomically(path, serialiseList(list));
  if (written.ok) {
    const active = list.entries.filter(({ status }) => status === 'active').length;
    out.write(`wrote ${path}: ${String(active)} active, ${String(list.entries.length - active)} pruned\n`);
    out.write(describeDifference(committed, list.entries));
  }
  return written;
}

export async function curate(options: CurateOptions): Promise<number> {
  const { paths, ports, out, error } = options;
  const notify = (message: string): void => {
    error.write(`${PROGRAM}: ${message}\n`);
  };
  const inputs = prepare(paths, options.questions ?? QUESTIONS);
  if (!inputs.ok) {
    notify(inputs.error);
    return 1;
  }
  const batches = pendingBatches(inputs.value);
  out.write(describePlan(inputs.value, batches));
  if (options.dryRun) {
    return 0;
  }
  const key = options.readKey()?.trim() ?? '';
  if (key === '') {
    notify(`${KEY_NAME} is not set`);
    return 1;
  }
  const service = createService(key, { ...ports, notify });
  const asked = await askAll(inputs.value, batches, service, out);
  const { requests, inputTokens } = service.spent();
  out.write(`spent: ${String(requests)} requests, ${String(inputTokens)} input tokens\n`);
  const finished = asked.ok ? finish(inputs.value, paths.list, out) : asked;
  if (!finished.ok) {
    notify(finished.error);
    return 1;
  }
  return 0;
}

const REPO_ROOT = nodePath.resolve(import.meta.dirname, '../..');

export const DEFAULT_PATHS: CuratePaths = {
  pools: nodePath.join(import.meta.dirname, 'pools.json'),
  exceptions: nodePath.join(import.meta.dirname, 'exceptions.json'),
  catalogue: nodePath.join(REPO_ROOT, 'data/catalogue/stats.json'),
  weights: nodePath.join(REPO_ROOT, 'data/weights.json'),
  list: nodePath.join(REPO_ROOT, 'data/rare-jewels/tracked.json'),
  checkpoint: nodePath.join(import.meta.dirname, '.checkpoint.json'),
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

async function main(argv: readonly string[]): Promise<number> {
  const dryRun = parseDryRun(argv);
  if (dryRun === undefined) {
    process.stderr.write(USAGE);
    return 1;
  }
  return curate({
    paths: DEFAULT_PATHS,
    dryRun,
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
}

if (isInvokedDirectly(import.meta.url)) {
  // `process.exitCode`, not `process.exit(1)`: an immediate exit truncates a piped write.
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    // The name only: a runtime message can quote the API key.
    process.stderr.write(`${PROGRAM}: ${describeThrown(error)}\n`);
    process.exitCode = 1;
  }
}
