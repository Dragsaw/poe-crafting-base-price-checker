import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import { expect, it } from 'vitest';

import { readAtHead } from './read-at-head.ts';

const REPO_ROOT = nodePath.join(import.meta.dirname, '../..');

it('gives the text of a committed file', () => {
  const text = readAtHead(REPO_ROOT, 'package.json');
  expect(text.ok && JSON.parse(text.value ?? '')).toMatchObject({ name: (JSON.parse(readFileSync(nodePath.join(REPO_ROOT, 'package.json'), 'utf8')) as { name: string }).name });
});

it('gives undefined for a file that HEAD does not have', () => {
  expect(readAtHead(REPO_ROOT, 'no/such-file.json')).toEqual({ ok: true, value: undefined });
});

it('is an error outside a repository, never an absent file', () => {
  expect(readAtHead(nodePath.join(tmpdir(), 'no-such-directory'), 'package.json')).toEqual({ ok: false, error: expect.stringContaining('git ls-tree') as unknown });
});
