import { readdir } from 'node:fs/promises';
import nodePath from 'node:path';

import { expect, it } from 'vitest';

import { LOCAL_DATA_FILE } from '../app-identity.ts';
import { createLocalDataStoreFile } from './local-data-store-file.ts';
import { useTemporaryDirectories } from '../test-support/temporary-directory.ts';

const freshDirectory = useTemporaryDirectories('advisor-local-data-');

it('loads nothing before the first save', async () => {
  expect(await createLocalDataStoreFile(await freshDirectory()).load()).toBeUndefined();
});

it('loads what it saved last, and leaves only local-data.json behind', async () => {
  const directory = await freshDirectory();
  const store = createLocalDataStoreFile(directory);
  await store.save('{"first":1}\n');
  await store.save('{"second":2}\n');
  expect(await store.load()).toBe('{"second":2}\n');
  expect(await readdir(directory)).toEqual([LOCAL_DATA_FILE]);
});

it('creates a userData folder that does not exist yet', async () => {
  const directory = nodePath.join(await freshDirectory(), 'poe-advisor');
  const store = createLocalDataStoreFile(directory);
  await store.save('{"first":1}\n');
  expect(await store.load()).toBe('{"first":1}\n');
});
