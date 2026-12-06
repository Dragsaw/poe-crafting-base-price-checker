import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import nodePath from 'node:path';

import { LOCAL_DATA_FILE } from '../app-identity.ts';
import type { LocalDataStorePort } from '../ports/local-data-store.ts';

/** A file-system error that means the file is not there, as against one that failed to read. */
const isNotFound = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** `local-data.json` in `directory` (the `userData` folder, AD-41). A save never leaves half a file. */
export function createLocalDataStoreFile(directory: string): LocalDataStorePort {
  const file = nodePath.join(directory, LOCAL_DATA_FILE);
  const temporary = `${file}.tmp`;
  return {
    async load() {
      try {
        return await readFile(file, 'utf8');
      } catch (error) {
        if (isNotFound(error)) {
          return;
        }
        throw error;
      }
    },
    async save(text) {
      await mkdir(directory, { recursive: true });
      await writeFile(temporary, text, 'utf8');
      await rename(temporary, file);
    },
  };
}
