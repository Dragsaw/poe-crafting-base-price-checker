import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import nodePath from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { parseEnvelope } from '@poe/contracts';
import type { z } from 'zod';

import type { Result } from './result.ts';

/** Reads and writes of JSON files for the operator tools. An error names the path. */

const MAX_ISSUES = 10;

export function describeIssues(issues: readonly z.core.$ZodIssue[]): string {
  const shown = issues.slice(0, MAX_ISSUES).map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
  const hidden = issues.length - shown.length;
  return [...shown, ...(hidden > 0 ? [`and ${String(hidden)} more`] : [])].join('; ');
}

const hasCode = (error: unknown, codes: readonly string[]): boolean =>
  error instanceof Error && 'code' in error && typeof error.code === 'string' && codes.includes(error.code);

/** `undefined` for an absent file, which is not an error here. */
export function readText(path: string): Result<string | undefined> {
  try {
    return { ok: true, value: readFileSync(path, 'utf8') };
  } catch (error) {
    return hasCode(error, ['ENOENT']) ? { ok: true, value: undefined } : { ok: false, error: `cannot read ${path}: ${String(error)}` };
  }
}

export function parseJson(path: string, text: string): Result<{ readonly data: unknown }> {
  try {
    const data: unknown = JSON.parse(text);
    return { ok: true, value: { data } };
  } catch (error) {
    return { ok: false, error: `cannot read ${path}: ${String(error)}` };
  }
}

/** `undefined` for an absent file. */
export function readJson(path: string): Result<{ readonly data: unknown } | undefined> {
  const text = readText(path);
  return text.ok && text.value !== undefined ? parseJson(path, text.value) : (text as Result<undefined>);
}

export interface Format<S extends z.ZodType> {
  readonly schema: S;
  readonly version?: string;
}

export function parseData<S extends z.ZodType>(path: string, data: unknown, { schema, version }: Format<S>): Result<z.infer<S>> {
  const parsed = parseEnvelope(schema, data, version);
  if (parsed.ok) {
    return { ok: true, value: parsed.value };
  }
  const detail = parsed.reason === 'invalid' ? describeIssues(parsed.issues) : `${parsed.reason} schemaVersion ${parsed.found}, expected ${parsed.expected}`;
  return { ok: false, error: `${path} is refused: ${detail}` };
}

/** `undefined` for an absent file. */
export function readEnvelope<S extends z.ZodType>(path: string, format: Format<S>): Result<z.infer<S> | undefined> {
  const read = readJson(path);
  if (!read.ok) {
    return read;
  }
  return read.value === undefined ? { ok: true, value: undefined } : parseData(path, read.value.data, format);
}

/** Turns an absent file into an error. */
export function required<T>(path: string, result: Result<T | undefined>): Result<T> {
  if (!result.ok) {
    return result;
  }
  return result.value === undefined ? { ok: false, error: `${path} is absent` } : { ok: true, value: result.value };
}

export interface RenamePorts {
  readonly rename: (from: string, to: string) => void;
  readonly sleep: (ms: number) => Promise<unknown>;
}

/** Another program that has the target open makes a rename fail on Windows for as long as it reads. */
const LOCKED = ['EPERM', 'EACCES', 'EBUSY'];
const RENAME_WAITS_MS = [100, 400, 1500] as const;

const REAL_PORTS: RenamePorts = { rename: renameSync, sleep: delay };

async function renameWithRetry(from: string, to: string, ports: RenamePorts, attempt = 0): Promise<Result<undefined>> {
  try {
    ports.rename(from, to);
    return { ok: true, value: undefined };
  } catch (error) {
    const wait = hasCode(error, LOCKED) ? RENAME_WAITS_MS[attempt] : undefined;
    if (wait === undefined) {
      return { ok: false, error: `cannot replace ${to}: ${String(error)}; the new contents are in ${from}: move that file into place before the next run, which overwrites it` };
    }
    await ports.sleep(wait);
    return renameWithRetry(from, to, ports, attempt + 1);
  }
}

/** `force` ignores an absent file only: a parent that is a file still throws on Linux, and would hide the first error. */
function removeQuietly(path: string): void {
  try {
    rmSync(path, { force: true });
  } catch {
    // The caller reports the failed write.
  }
}

/** A sibling temporary file renamed into place: a failed write never leaves a truncated target. */
export async function writeAtomically(path: string, text: string, ports: RenamePorts = REAL_PORTS): Promise<Result<undefined>> {
  const temporaryPath = `${path}.tmp`;
  try {
    mkdirSync(nodePath.dirname(path), { recursive: true });
    writeFileSync(temporaryPath, text);
  } catch (error) {
    removeQuietly(temporaryPath);
    return { ok: false, error: `cannot write ${path}: ${String(error)}` };
  }
  return renameWithRetry(temporaryPath, path, ports);
}
