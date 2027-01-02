import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { type DatasetFile, DatasetFileSchema } from '@poe/contracts';

import { isInvokedDirectly } from '../entry-guard/is-invoked-directly.ts';
import { parseData, parseJson } from '../json-files/json-files.ts';
import type { Output, Result } from '../json-files/result.ts';

const PROGRAM = 'price-alert';
const USAGE = 'usage: node tools/price-alert/price-alert.ts [--limit-hours <hours, 0 or more>]\n';
const PAGE = 'https://dragsaw.github.io/poe-crafting-base-price-checker/';
export const DATASET_URLS = [`${PAGE}dataset.json`, `${PAGE}rare-jewels/dataset.json`] as const;
const RUNBOOK = 'ops/pi/README.md, "The prices are old: check this first"';

const DEFAULT_LIMIT_HOURS = 14;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const FETCH_TIMEOUT_MS = 60_000;
const RETRY_PAUSE_MS = 30_000;

export interface PriceAlertPorts {
  readonly now: () => number;
  readonly pause: (ms: number) => Promise<unknown>;
  readonly out: Output;
  readonly error: Output;
}

/** An empty text is an absent limit: the workflow passes one on a schedule. */
function parseLimitHours(arguments_: readonly string[]): Result<number> {
  let text: string | undefined;
  try {
    text = parseArgs({ args: [...arguments_], options: { 'limit-hours': { type: 'string' } }, strict: true }).values['limit-hours'];
  } catch (error) {
    return { ok: false, error: String(error) };
  }
  if (text === undefined || text === '') {
    return { ok: true, value: DEFAULT_LIMIT_HOURS };
  }
  // `Number` alone reads ' ' as 0 and accepts 'Infinity', which would silence the alert.
  const hours = /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : NaN;
  return Number.isFinite(hours) ? { ok: true, value: hours } : { ok: false, error: `--limit-hours "${text}" is not a number of hours` };
}

async function readDataset(url: string): Promise<Result<DatasetFile>> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    const text = await response.text();
    if (!response.ok) {
      return { ok: false, error: `cannot read ${url}: HTTP ${String(response.status)}` };
    }
    const json = parseJson(url, text);
    return json.ok ? parseData(url, json.value.data, { schema: DatasetFileSchema }) : json;
  } catch (error) {
    const cause = error instanceof Error && error.cause !== undefined ? ` (${String(error.cause)})` : '';
    return { ok: false, error: `cannot read ${url}: ${String(error)}${cause}` };
  }
}

async function readWithRetry(url: string, pause: PriceAlertPorts['pause']): Promise<Result<DatasetFile>> {
  const first = await readDataset(url);
  if (first.ok) {
    return first;
  }
  await pause(RETRY_PAUSE_MS);
  return readDataset(url);
}

const priceTimes = (file: DatasetFile): number[] =>
  file.entries.flatMap(({ price }) => (price.state === 'priced' ? Date.parse(price.observation.observedAt) : []));

/** Rounds up, so an age just over the limit never prints as the limit itself. */
function describeAge(ms: number): string {
  const minutes = Math.ceil(ms / MINUTE_MS);
  return `${String(Math.floor(minutes / 60))} h ${String(minutes % 60)} min`;
}

/** The exit code: 0 while the newest price of both files together is within the limit. */
export async function checkPriceAge(arguments_: readonly string[], ports: PriceAlertPorts): Promise<number> {
  const fail = (message: string): number => {
    ports.error.write(`${PROGRAM}: ${message}\n`);
    return 1;
  };

  const limit = parseLimitHours(arguments_);
  if (!limit.ok) {
    return fail(`${limit.error}\n${USAGE.trimEnd()}`);
  }

  const files = await Promise.all(DATASET_URLS.map(async (url) => readWithRetry(url, ports.pause)));
  const unreadable = files.flatMap((file) => (file.ok ? [] : file.error));
  if (unreadable.length > 0) {
    return fail(`the age of the prices is unknown: ${unreadable.join('; ')}`);
  }

  const times = files.flatMap((file) => (file.ok ? priceTimes(file.value) : []));
  if (times.length === 0) {
    return fail(`no file holds a price: ${DATASET_URLS.join(', ')}`);
  }

  const newest = Math.max(...times);
  const newestText = `the newest price is from ${new Date(newest).toISOString()}`;
  const age = ports.now() - newest;
  if (age < 0) {
    return fail(`${newestText}, which is in the future: the age of the prices is unknown`);
  }
  const ageText = `${newestText}, ${describeAge(age)} ago; the limit is ${String(limit.value)} h`;
  if (age > limit.value * HOUR_MS) {
    return fail(`the prices are too old: ${ageText}. See ${RUNBOOK}`);
  }
  ports.out.write(`${PROGRAM}: ${ageText}\n`);
  return 0;
}

if (isInvokedDirectly(import.meta.url)) {
  // `process.exitCode`, not `process.exit(1)`: an immediate exit truncates a piped write.
  process.exitCode = await checkPriceAge(process.argv.slice(2), {
    now: () => Date.now(),
    pause: delay,
    out: process.stdout,
    error: process.stderr,
  });
}
