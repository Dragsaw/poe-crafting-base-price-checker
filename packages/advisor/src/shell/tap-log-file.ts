import { appendFile, rename, stat } from 'node:fs/promises';
import nodePath from 'node:path';

import { TAP_LOG_FILE, TAP_LOG_ROTATED_FILE } from './app-identity.ts';
import type { TapLogStorePort } from './ports/tap-log-store.ts';

/** AD-42's fixed rotation size. */
const ROTATE_BYTES = 5 * 1024 * 1024;

async function rotateAbove(file: string, rotated: string, limitBytes: number): Promise<void> {
  try {
    const stats = await stat(file);
    if (stats.size > limitBytes) {
      await rename(file, rotated);
    }
  } catch {
    // No file yet, or a failed rename: the line is appended to the current file regardless.
  }
}

/** Appends to `taps.jsonl` in `directory` (the `userData` folder, AD-41), one write at a time. */
export function createTapLogFile(directory: string, rotateBytes = ROTATE_BYTES): TapLogStorePort {
  const file = nodePath.join(directory, TAP_LOG_FILE);
  const rotated = nodePath.join(directory, TAP_LOG_ROTATED_FILE);
  let previous: Promise<unknown> = Promise.resolve();

  async function write(line: string): Promise<void> {
    await rotateAbove(file, rotated, rotateBytes);
    await appendFile(file, `${line}\n`, 'utf8');
  }

  // Serial, so a rotation never races an append.
  async function writeAfter(before: Promise<unknown>, line: string): Promise<void> {
    await Promise.allSettled([before]);
    await write(line);
  }

  return {
    append(line) {
      const written = writeAfter(previous, line);
      previous = written;
      return written;
    },
  };
}
