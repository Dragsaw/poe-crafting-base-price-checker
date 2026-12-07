import { open, stat } from 'node:fs/promises';

import type { SettingsFilePort } from '../ports/settings-file.ts';

/** A file-system error that means the file is not there, as against one that failed to read. */
const isNotFound = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** A Settings Line is one short line (AD-37); a longer first line fails to parse as unreadable. */
const FIRST_LINE_BYTES = 4096;

const BYTE_ORDER_MARK = /^\u{FEFF}/u;

export function createSettingsFileNode(): SettingsFilePort {
  return {
    async modifiedAt(path) {
      try {
        const stats = await stat(path);
        return stats.mtimeMs;
      } catch (error) {
        if (isNotFound(error)) {
          return;
        }
        throw error;
      }
    },
    async readFirstLine(path) {
      let handle;
      try {
        handle = await open(path, 'r');
      } catch (error) {
        if (isNotFound(error)) {
          return;
        }
        throw error;
      }
      try {
        const buffer = Buffer.alloc(FIRST_LINE_BYTES);
        const { bytesRead } = await handle.read(buffer, 0, FIRST_LINE_BYTES, 0);
        const [firstLine = ''] = buffer.toString('utf8', 0, bytesRead).replace(BYTE_ORDER_MARK, '').split('\n', 1);
        return firstLine;
      } finally {
        await handle.close();
      }
    },
  };
}
