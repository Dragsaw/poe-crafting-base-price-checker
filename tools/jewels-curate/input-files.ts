import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import nodePath from 'node:path';

import {
  flattenStatCatalogue,
  parseEnvelope,
  RARE_JEWELS_TRACKED_SCHEMA_VERSION,
  RareJewelTrackedFileSchema,
  StatCatalogueSchema,
  WEIGHTS_SCHEMA_VERSION,
  WeightsFileSchema,
} from '@poe/contracts';
import type { RareJewelArchetype, RareJewelTrackedFile, WeightsFile } from '@poe/contracts';
import type { z } from 'zod';

import { type Exceptions, ExceptionsSchema } from './decision.ts';
import type { Result } from './result.ts';

/** Reads of the files that both commands use. An error names the path. */

const MAX_ISSUES = 10;

function describeIssues(issues: readonly z.core.$ZodIssue[]): string {
  const shown = issues.slice(0, MAX_ISSUES).map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
  const hidden = issues.length - shown.length;
  return [...shown, ...(hidden > 0 ? [`and ${String(hidden)} more`] : [])].join('; ');
}

const isAbsent = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** `undefined` for an absent file, which is not an error here. */
export function readJson(path: string): Result<{ readonly data: unknown } | undefined> {
  try {
    const data: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return { ok: true, value: { data } };
  } catch (error) {
    return isAbsent(error) ? { ok: true, value: undefined } : { ok: false, error: `cannot read ${path}: ${String(error)}` };
  }
}

/** A sibling temporary file renamed into place: a failed write never leaves a truncated target. */
export function writeAtomically(path: string, text: string): Result<undefined> {
  const temporaryPath = `${path}.tmp`;
  try {
    mkdirSync(nodePath.dirname(path), { recursive: true });
    writeFileSync(temporaryPath, text);
    renameSync(temporaryPath, path);
    return { ok: true, value: undefined };
  } catch (error) {
    rmSync(temporaryPath, { force: true });
    return { ok: false, error: `cannot write ${path}: ${String(error)}` };
  }
}

interface Format<S extends z.ZodType> {
  readonly schema: S;
  readonly version?: string;
}

function parseFile<S extends z.ZodType>(path: string, data: unknown, { schema, version }: Format<S>): Result<z.infer<S>> {
  const parsed = parseEnvelope(schema, data, version);
  if (parsed.ok) {
    return { ok: true, value: parsed.value };
  }
  const detail = parsed.reason === 'invalid' ? describeIssues(parsed.issues) : `${parsed.reason} schemaVersion ${parsed.found}, expected ${parsed.expected}`;
  return { ok: false, error: `${path} is refused: ${detail}` };
}

function readEnvelope<S extends z.ZodType>(path: string, format: Format<S>): Result<z.infer<S> | undefined> {
  const read = readJson(path);
  if (!read.ok) {
    return read;
  }
  return read.value === undefined ? { ok: true, value: undefined } : parseFile(path, read.value.data, format);
}

/** Turns an absent file into an error. */
export function required<T>(path: string, result: Result<T | undefined>): Result<T> {
  if (!result.ok) {
    return result;
  }
  return result.value === undefined ? { ok: false, error: `${path} is absent` } : { ok: true, value: result.value };
}

const TRACKED_FORMAT = { schema: RareJewelTrackedFileSchema, version: RARE_JEWELS_TRACKED_SCHEMA_VERSION };

export const readWeights = (path: string): Result<WeightsFile | undefined> =>
  readEnvelope(path, { schema: WeightsFileSchema, version: WEIGHTS_SCHEMA_VERSION });

export const readTrackedList = (path: string): Result<RareJewelTrackedFile | undefined> => readEnvelope(path, TRACKED_FORMAT);

/** `pools.json` is a tracked file without entries, so the load refusals of AD-47 hold for it. */
export function readPools(path: string): Result<readonly RareJewelArchetype[]> {
  const read = required(path, readJson(path));
  if (!read.ok) {
    return read;
  }
  const { data } = read.value;
  const parsed = parseFile(path, typeof data === 'object' && data !== null ? { ...data, entries: [] } : data, TRACKED_FORMAT);
  return parsed.ok ? { ok: true, value: parsed.value.archetypes } : parsed;
}

export function readExceptions(path: string): Result<Exceptions> {
  const read = required(path, readJson(path));
  if (!read.ok) {
    return read;
  }
  const parsed = ExceptionsSchema.safeParse(read.value.data);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: `${path} is refused: ${describeIssues(parsed.error.issues)}` };
}

/** The text of each stat id. A blank text counts as no text. */
export function readStatTexts(path: string): Result<ReadonlyMap<string, string>> {
  const read = required(path, readEnvelope(path, { schema: StatCatalogueSchema }));
  return read.ok
    ? { ok: true, value: new Map(flattenStatCatalogue(read.value).filter(({ text }) => text.trim() !== '').map(({ id, text }) => [id, text])) }
    : read;
}
