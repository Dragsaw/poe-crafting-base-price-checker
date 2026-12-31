import { readFileSync, rmSync, writeFileSync } from 'node:fs';

import type { Result } from '../json-files/result.ts';

/** One live run at a time: two runs would pay twice, and the last save would drop answers of the other. */

function holderOf(path: string): string {
  try {
    const text = readFileSync(path, 'utf8').trim();
    return /^\d{1,10}$/.test(text) ? `process ${text}` : 'an unknown process';
  } catch {
    return 'an unknown process';
  }
}

/** Gives the release. A killed run leaves its lock, and the operator deletes it: a process id can be reused. */
export function takeLock(path: string): Result<() => void> {
  try {
    writeFileSync(path, `${String(process.pid)}\n`, { flag: 'wx' });
  } catch (error) {
    const isHeld = error instanceof Error && 'code' in error && error.code === 'EEXIST';
    return {
      ok: false,
      error: isHeld ? `${path} exists: ${holderOf(path)} has an active run. If that process is gone, delete the file` : `cannot create ${path}: ${String(error)}`,
    };
  }
  const remove = (): void => {
    rmSync(path, { force: true });
  };
  // Each save is synchronous up to its rename, so no half-written file is in place when Ctrl+C arrives.
  const stop = (): void => {
    try {
      remove();
    } finally {
      // This listener is gone by now, so the signal ends the process.
      process.kill(process.pid, 'SIGINT');
    }
  };
  process.once('SIGINT', stop);
  return {
    ok: true,
    value: () => {
      process.off('SIGINT', stop);
      remove();
    },
  };
}
