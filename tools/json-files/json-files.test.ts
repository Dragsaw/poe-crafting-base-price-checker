import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { describeIssues, readEnvelope, readJson, required, writeAtomically } from './json-files.ts';

const opened: string[] = [];

/** The path of a file that does not exist yet, in a new directory. */
function newPath(): string {
  const directory = mkdtempSync(nodePath.join(tmpdir(), 'json-files-'));
  opened.push(directory);
  return nodePath.join(directory, 'target.json');
}

afterEach(() => {
  for (const directory of opened.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** Fails the first `failures` renames with `code`. */
function flakyPorts(failures: number, code: string) {
  const waits: number[] = [];
  let calls = 0;
  const rename = (from: string, to: string): void => {
    calls += 1;
    if (calls <= failures) {
      throw Object.assign(new Error('locked'), { code });
    }
    renameSync(from, to);
  };
  const sleep = async (ms: number): Promise<void> => {
    waits.push(ms);
    await Promise.resolve();
  };
  return { rename, sleep, waits };
}

describe('writeAtomically', () => {
  it('creates the directory, replaces the file and leaves no temporary file', async () => {
    const nested = nodePath.join(nodePath.dirname(newPath()), 'new/target.json');
    expect(await writeAtomically(nested, 'one')).toEqual({ ok: true, value: undefined });
    expect(await writeAtomically(nested, 'two')).toEqual({ ok: true, value: undefined });
    expect(readFileSync(nested, 'utf8')).toBe('two');
    expect(existsSync(`${nested}.tmp`)).toBe(false);
  });

  it('tries again while another program holds the target', async () => {
    const path = newPath();
    writeFileSync(path, 'old');
    const ports = flakyPorts(2, 'EPERM');
    expect(await writeAtomically(path, 'new', ports)).toEqual({ ok: true, value: undefined });
    expect(ports.waits).toEqual([100, 400]);
    expect(readFileSync(path, 'utf8')).toBe('new');
  });

  it.each([
    ['EBUSY', 3],
    ['EXDEV', 0],
  ])('keeps the old target and the new contents when %s stays', async (code, waits) => {
    const path = newPath();
    writeFileSync(path, 'old');
    const ports = flakyPorts(Infinity, code);
    const result = await writeAtomically(path, 'new', ports);
    expect(result).toEqual({ ok: false, error: expect.stringContaining(`the new contents are in ${path}.tmp: move that file into place before the next run`) as unknown });
    expect(ports.waits).toHaveLength(waits);
    expect(readFileSync(path, 'utf8')).toBe('old');
    expect(readFileSync(`${path}.tmp`, 'utf8')).toBe('new');
  });

  it('names the target when the temporary file cannot be written', async () => {
    const path = newPath();
    writeFileSync(path, 'a file, not a directory');
    const below = nodePath.join(path, 'target.json');
    expect(await writeAtomically(below, 'new')).toEqual({ ok: false, error: expect.stringContaining(`cannot write ${below}`) as unknown });
  });
});

describe('reads', () => {
  const format = { schema: z.object({ schemaVersion: z.string(), a: z.number() }) };

  it('gives undefined for an absent file, and an error where the file is required', () => {
    const path = newPath();
    expect(readJson(path)).toEqual({ ok: true, value: undefined });
    expect(required(path, readEnvelope(path, format))).toEqual({ ok: false, error: `${path} is absent` });
  });

  it('names a file that is not JSON or has another form', () => {
    const path = newPath();
    writeFileSync(path, '{');
    expect(readEnvelope(path, format)).toEqual({ ok: false, error: expect.stringContaining(`cannot read ${path}`) as unknown });
    writeFileSync(path, '{"schemaVersion":"1.0.0","a":"x"}');
    expect(readEnvelope(path, format)).toEqual({ ok: false, error: expect.stringMatching(/is refused: a: /) as unknown });
  });

  it('shows ten issues and counts the others', () => {
    const issues = z.array(z.number()).safeParse(Array.from({ length: 12 }, () => 'x')).error?.issues ?? [];
    expect(describeIssues(issues)).toMatch(/^0: .*9: .*and 2 more$/);
  });
});
