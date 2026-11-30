import { execFile } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';

import { TrackedFileSchema } from '@poe/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createJsonReader, REPO_ROOT } from './lookup';
import { loadWeights } from './lookup-weights';
import { isTrackedFile, regenerateEntries } from './regenerate-entries';

const SCRIPT = fileURLToPath(new URL('regenerate.ts', import.meta.url));
const FROZEN = nodePath.join(REPO_ROOT, 'test', 'fixtures', 'frozen-data');
const LIVE_TRACKED = nodePath.join(REPO_ROOT, 'data', 'tracked.json');

/** What the script must write and print for the frozen fixture. */
function expectedFromFixture(): { text: string; summary: unknown } {
  const read = createJsonReader(FROZEN);
  const tracked = read('tracked.json');
  if (!isTrackedFile(tracked)) {
    throw new Error('the frozen tracked.json fails the contracts schema');
  }
  const { file, summary } = regenerateEntries(tracked, loadWeights((path) => read(nodePath.basename(path))));
  return { text: `${JSON.stringify(file, undefined, 2)}\n`, summary };
}

interface Run {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function runScript(arguments_: readonly string[]): Promise<Run> {
  return new Promise((done) => {
    const child = execFile(process.execPath, [SCRIPT, ...arguments_], { encoding: 'utf8' }, (_error, stdout, stderr) => {
      done({ code: child.exitCode, stdout, stderr });
    });
  });
}

describe('pnpm tracked:regenerate', () => {
  let root = '';
  let trackedPath = '';

  beforeEach(() => {
    root = mkdtempSync(nodePath.join(tmpdir(), 'tracked-regenerate-'));
    mkdirSync(nodePath.join(root, 'data'));
    for (const name of ['tracked.json', 'weights.json']) {
      copyFileSync(nodePath.join(FROZEN, name), nodePath.join(root, 'data', name));
    }
    trackedPath = nodePath.join(root, 'data', 'tracked.json');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('rewrites the temp copy in two-space JSON with one trailing LF, prints the summary, and leaves data/ alone', async () => {
    const live = readFileSync(LIVE_TRACKED, 'utf8');
    const expected = expectedFromFixture();
    expect(expected.text).not.toBe(readFileSync(trackedPath, 'utf8'));

    const run = await runScript(['--root', root]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(JSON.parse(run.stdout)).toEqual(expected.summary);
    const text = readFileSync(trackedPath, 'utf8');
    expect(text).toBe(expected.text);
    expect(text).not.toContain('\r');
    expect(TrackedFileSchema.safeParse(JSON.parse(text)).success).toBe(true);
    expect(readFileSync(LIVE_TRACKED, 'utf8')).toBe(live);
  });

  it('reaches a fixed point: a second run leaves the file byte-identical', async () => {
    const first = await runScript(['--root', root]);
    expect(first.code, first.stderr).toBe(0);
    const once = readFileSync(trackedPath, 'utf8');

    const second = await runScript(['--root', root]);

    expect(second.code, second.stderr).toBe(0);
    expect(readFileSync(trackedPath, 'utf8')).toBe(once);
  });

  it('exits 1 on a tracked.json that fails the contracts schema, and leaves it unchanged', async () => {
    const invalid = '{ "entries": "not a list" }\n';
    writeFileSync(trackedPath, invalid, 'utf8');

    const run = await runScript(['--root', root]);

    expect(run.code).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('data/tracked.json: fails the contracts schema');
    expect(readFileSync(trackedPath, 'utf8')).toBe(invalid);
  });

  it('exits 1 with the usage on an unknown argument, and writes neither the temp copy nor data/', async () => {
    const before = readFileSync(trackedPath, 'utf8');
    const live = readFileSync(LIVE_TRACKED, 'utf8');

    const run = await runScript(['--bogus', root]);

    expect(run.code).toBe(1);
    expect(run.stderr).toContain('usage: pnpm tracked:regenerate');
    expect(readFileSync(trackedPath, 'utf8')).toBe(before);
    expect(readFileSync(LIVE_TRACKED, 'utf8')).toBe(live);
  });

  it('is reachable at the script name', () => {
    const manifest = JSON.parse(readFileSync(nodePath.join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const script = manifest.scripts['tracked:regenerate'];

    expect(script).toBe('node .claude/skills/tracked-json/scripts/regenerate.ts');
    expect(nodePath.resolve(REPO_ROOT, (script ?? '').split(/\s+/).at(-1) ?? '')).toBe(SCRIPT);
  });
});
