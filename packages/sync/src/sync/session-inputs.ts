import { parseEnvelope, SyncProgressFileSchema } from '@poe/contracts';
import type { ClockPort, FilesystemPort } from '@poe/contracts';

import { CATALOGUE_FILTERS_PATH, CATALOGUE_STATS_PATH } from '../catalogue/catalogue-ids.ts';
import { WEIGHTS_PATH } from '../catalogue/weights-ids.ts';
import { isStaleState, LOCK_PATH, readLock } from '../chunk/lock.ts';
import { CRAFTING_BASES_PROFILE } from '../chunk/sync-profile.ts';
import type { ProfileFiles } from '../chunk/sync-profile.ts';
import { CONFIG_PATH } from '../load-config.ts';
import { CURRENCIES_PATH } from '../pricing/load-currencies.ts';
import { CATALOGUE_ITEMS_PATH } from '../pricing/load-item-types.ts';
import { otherProgressPaths } from '../rare-jewels/profile-selection.ts';

/** The hand-owned inputs every profile reads. */
const SHARED_INPUT_PATHS: readonly string[] = [
  CONFIG_PATH,
  CURRENCIES_PATH,
  WEIGHTS_PATH,
  CATALOGUE_ITEMS_PATH,
  CATALOGUE_STATS_PATH,
  CATALOGUE_FILTERS_PATH,
];

/**
 * Files a chunk reads, never writes: a change ends an input wait, the gate is due. The progress of
 * another profile is one (AD-46). The own one is not: each chunk writes it, so the gate would stay due.
 */
export function inputPathsOf(profile: ProfileFiles): readonly string[] {
  return [profile.paths.tracked, ...SHARED_INPUT_PATHS, ...otherProgressPaths(profile.paths.progress)];
}

export const INPUT_PATHS: readonly string[] = inputPathsOf(CRAFTING_BASES_PROFILE);

/** Presence and `modifiedAt` of every input as one string; a transient fs fault marks its path. */
export async function inputSignature(
  fs: FilesystemPort,
  profile: ProfileFiles = CRAFTING_BASES_PROFILE,
): Promise<string> {
  const parts = await Promise.all(
    inputPathsOf(profile).map(async (path) => {
      try {
        return [path, await fs.exists(path), await fs.lastModifiedAt(path)];
      } catch {
        return [path, 'error'];
      }
    }),
  );
  return JSON.stringify(parts);
}

/**
 * `signature` without the progress of the other profiles: a session under one of them writes that
 * file in each chunk, so it must not end a wait that has an end time (AD-46).
 */
export function withoutOtherProgress(
  signature: string,
  profile: ProfileFiles = CRAFTING_BASES_PROFILE,
): string {
  const others = new Set(otherProgressPaths(profile.paths.progress));
  const parts = JSON.parse(signature) as readonly (readonly [string, ...unknown[]])[];
  return JSON.stringify(parts.filter(([path]) => !others.has(path)));
}

/** `true` when the lock file is absent or stale; a read that throws is `false`: poll on. */
export async function isLockFree(fs: FilesystemPort, clock: ClockPort): Promise<boolean> {
  try {
    const found = await readLock(fs);
    return found.state === 'absent' ? true : (await isStaleState(fs, found, clock.now(), LOCK_PATH));
  } catch {
    return false;
  }
}

/** The `notBefore` in the profile's progress file, where it is readable and still after `now`. */
export async function pendingNotBefore(
  fs: FilesystemPort,
  now: string,
  profile: ProfileFiles = CRAFTING_BASES_PROFILE,
): Promise<string | undefined> {
  try {
    const text = await fs.readTextFile(profile.paths.progress);
    if (text === undefined) {
      return undefined;
    }
    const parsed = parseEnvelope(SyncProgressFileSchema, JSON.parse(text));
    const notBefore = parsed.ok ? parsed.value.notBefore : undefined;
    return notBefore !== undefined && Date.parse(notBefore) > Date.parse(now) ? notBefore : undefined;
  } catch {
    return undefined;
  }
}
