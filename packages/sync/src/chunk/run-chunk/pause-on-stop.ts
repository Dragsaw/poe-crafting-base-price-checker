import type { ClockPort, FilesystemPort } from '@poe/contracts';

import { acquireLock, isOwnLockReleased } from '../lock.ts';
import type { ChunkAuth } from '../run-chunk.ts';
import { loadPenaltyMemory, saveFromMemory } from './pause-deferral.ts';
import { hasLiveTime } from './pause-store.ts';
import type { UnsavedPause } from './pause-store.ts';

export interface StopSave {
  readonly fs: FilesystemPort;
  readonly clock: ClockPort;
  readonly pid: number;
  readonly auth: ChunkAuth;
  readonly progressPath: string;
  readonly unsaved: UnsavedPause;
  readonly log: (line: string) => void;
}

/** The last try of a session: its memory ends with the process. Never throws. */
export async function savePauseOnStop(stop: StopSave): Promise<void> {
  const { fs, clock, pid, auth, progressPath, unsaved, log } = stop;
  if (!hasLiveTime(unsaved.times, clock.now())) {
    return;
  }
  try {
    const acquisition = await acquireLock(fs, clock, pid);
    if (acquisition.kind === 'busy') {
      log('sync: another run holds the lock; the pause of this session is not saved');
      return;
    }
    const { lock: mine, broken } = acquisition;
    if (broken !== undefined) {
      log(`sync: broke the stale lock of pid ${String(broken.pid)} since ${broken.startedAt}`);
    }
    try {
      const memory = await loadPenaltyMemory(fs, progressPath, clock.now(), unsaved.times);
      await saveFromMemory({ ports: { fs, clock, auth }, log, mine, unsaved, progressPath }, memory);
      if (hasLiveTime(unsaved.times, clock.now())) {
        log('sync: the pause of this session is not saved');
      }
    } finally {
      await isOwnLockReleased(fs, mine);
    }
  } catch (error) {
    log(`sync: saving the pause at the stop failed: ${String(error)}`);
  }
}
