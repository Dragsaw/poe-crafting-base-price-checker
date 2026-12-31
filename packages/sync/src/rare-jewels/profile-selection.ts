/** Which workload the sync host runs, and the files of each one (AD-44, AD-46). */

import { LOCK_PATH } from '../chunk/lock.ts';
import { CRAFTING_BASES_PROFILE } from '../chunk/sync-profile.ts';
import type { ProfileFiles } from '../chunk/sync-profile.ts';

export const SYNC_PROFILE_ENV_VAR = 'POE_SYNC_PROFILE';

export type SyncProfileName = 'crafting-bases' | 'rare-jewels';

const DEFAULT_PROFILE_NAME: SyncProfileName = 'crafting-bases';

export type SyncProfilePaths = ProfileFiles['paths'] & {
  /** One lock for both profiles: one sync at a time (INV-14). */
  readonly lock: string;
};

export const SYNC_PROFILE_PATHS: Readonly<Record<SyncProfileName, SyncProfilePaths>> = {
  'crafting-bases': { ...CRAFTING_BASES_PROFILE.paths, lock: LOCK_PATH },
  'rare-jewels': {
    tracked: 'data/rare-jewels/tracked.json',
    dataset: 'data/rare-jewels/dataset.json',
    report: 'data/rare-jewels/sync-report.json',
    progress: 'data/rare-jewels/sync-progress.json',
    lock: LOCK_PATH,
  },
};

export type ProfileNameResult =
  | { readonly ok: true; readonly name: SyncProfileName }
  | { readonly ok: false; readonly message: string };

function isProfileName(value: string): value is SyncProfileName {
  return Object.hasOwn(SYNC_PROFILE_PATHS, value);
}

/** The refusal never echoes the value: a secret can be pasted on the wrong line of `.env`. */
export function parseSyncProfileName(
  environment: Readonly<Record<string, string | undefined>>,
): ProfileNameResult {
  const value = environment[SYNC_PROFILE_ENV_VAR] ?? '';
  if (value.trim() === '') {
    return { ok: true, name: DEFAULT_PROFILE_NAME };
  }
  return isProfileName(value)
    ? { ok: true, name: value }
    : {
        ok: false,
        message:
          `${SYNC_PROFILE_ENV_VAR} has an unknown value. ` +
          `The allowed values are ${Object.keys(SYNC_PROFILE_PATHS).join(' and ')}. Use no spaces around the value.`,
      };
}

/** The progress files of the other profiles; a path outside the map has none. */
export function otherProgressPaths(own: string): readonly string[] {
  const all = Object.values(SYNC_PROFILE_PATHS).map((paths) => paths.progress);
  return all.includes(own) ? all.filter((path) => path !== own) : [];
}
