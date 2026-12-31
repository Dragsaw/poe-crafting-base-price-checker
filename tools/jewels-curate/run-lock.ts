import { rmSync, writeFileSync } from 'node:fs';

import type { Result } from '../json-files/result.ts';

/** One live run at a time: two runs would pay twice, and the last save would drop answers of the other. */

/** Gives the release. A killed run leaves its lock, and the operator deletes it: a process id can be reused. */
export function takeLock(path: string): Result<() => void> {
  try {
    writeFileSync(path, `${String(process.pid)}\n`, { flag: 'wx' });
  } catch (error) {
    const isHeld = error instanceof Error && 'code' in error && error.code === 'EEXIST';
    return {
      ok: false,
      error: isHeld ? `${path} exists: another run is active. If none is, a run was killed: delete the file` : `cannot create ${path}: ${String(error)}`,
    };
  }
  return {
    ok: true,
    value: () => {
      rmSync(path, { force: true });
    },
  };
}
