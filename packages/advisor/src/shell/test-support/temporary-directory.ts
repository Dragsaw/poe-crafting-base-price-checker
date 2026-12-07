import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import { afterEach } from 'vitest';

/** A fresh directory per call, removed after each test. */
export function useTemporaryDirectories(prefix: string): () => Promise<string> {
  const directories: string[] = [];
  afterEach(async () => {
    await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
  });
  return async () => {
    const directory = await mkdtemp(nodePath.join(tmpdir(), prefix));
    directories.push(directory);
    return directory;
  };
}
