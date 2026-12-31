import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, it } from 'vitest';

import { run } from '../../tools/deferred-issues/deferred-issues.ts';

// AD-52, INV-17: AI runs only in `tools/jewels-curate/`. No file under `packages/`, a test
// included, spells the AI host, its key or that folder: no import rule sees a computed path.

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');

const FORBIDDEN = [
  { what: 'the AI host', pattern: /typesafe\.ai/i },
  { what: 'the AI key', pattern: /typesafe_api_key/i },
  { what: 'the curation tool', pattern: /jewels-curate/i },
] as const;

/** One `file:line` message per forbidden name. */
function offencesIn(file: string, text: string): string[] {
  return text.split('\n').flatMap((line, index) =>
    FORBIDDEN.filter(({ pattern }) => pattern.test(line)).map(({ what }) => `${file}:${String(index + 1)} names ${what}`),
  );
}

/** Tracked and unignored files, `-z` so that git quotes no path. */
function packageFiles(): string[] {
  const listed = run('git', ['-C', REPO_ROOT, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'packages/']);
  if (listed.status !== 0) {
    throw new Error(`git ls-files failed: ${listed.stderr}`);
  }
  return listed.stdout.split('\0').filter((file) => file !== '' && existsSync(path.resolve(REPO_ROOT, file)));
}

it('finds no AI host, key or curation tool name under packages/', () => {
  const files = packageFiles();
  expect(files).toContain('packages/sync/src/index.ts');

  expect(files.flatMap((file) => offencesIn(file, readFileSync(path.resolve(REPO_ROOT, file), 'utf8')))).toEqual([]);
});

it('names the file and the line of each forbidden name, in any case', () => {
  const file = 'packages/sync/src/example.ts';
  expect(offencesIn(file, "\nconst url = 'https://api.typesafe.ai/v1/systemone';")).toEqual([`${file}:2 names the AI host`]);
  expect(offencesIn(file, 'process.env.TYPESAFE_API_KEY')).toEqual([`${file}:1 names the AI key`]);
  expect(offencesIn(file, 'API.TypeSafe.AI')).toEqual([`${file}:1 names the AI host`]);
  expect(offencesIn(file, 'a typesafe parser')).toEqual([]);
});

it('catches a computed import path into the curation tool', () => {
  const text = [
    'const S = `${import.meta.dirname}/../../../tools/jewels-curate/index.ts`;',
    'await import(S);',
  ].join('\n');
  expect(offencesIn('packages/sync/src/example.ts', text)).toEqual(['packages/sync/src/example.ts:1 names the curation tool']);
});
