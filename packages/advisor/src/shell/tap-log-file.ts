import { appendFile, rename, stat } from 'node:fs/promises';
import nodePath from 'node:path';

import { REFRESH_LOG_FILE, REFRESH_LOG_ROTATED_FILE, TAP_LOG_FILE, TAP_LOG_ROTATED_FILE } from './app-identity.ts';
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

interface JsonLinesFileNames {
  readonly name: string;
  readonly rotatedName: string;
}

/** Appends to `name` in `directory` (the `userData` folder, AD-41), one write at a time, with one rotated copy. */
function createJsonLinesFile(directory: string, names: JsonLinesFileNames, rotateBytes = ROTATE_BYTES): TapLogStorePort {
  const file = nodePath.join(directory, names.name);
  const rotated = nodePath.join(directory, names.rotatedName);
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

/** AD-42's `taps.jsonl`. */
export function createTapLogFile(directory: string, rotateBytes = ROTATE_BYTES): TapLogStorePort {
  return createJsonLinesFile(directory, { name: TAP_LOG_FILE, rotatedName: TAP_LOG_ROTATED_FILE }, rotateBytes);
}

/** E04-REQ-07's `local-data.jsonl`. */
export function createRefreshLogFile(directory: string, rotateBytes = ROTATE_BYTES): TapLogStorePort {
  return createJsonLinesFile(directory, { name: REFRESH_LOG_FILE, rotatedName: REFRESH_LOG_ROTATED_FILE }, rotateBytes);
}
