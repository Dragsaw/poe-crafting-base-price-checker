import { SYNC_PROGRESS_SCHEMA_VERSION } from '@poe/contracts';
import type { FakeFilesystemPort, FilesystemPort } from '@poe/contracts';

import type { SyncProfile } from '../chunk/sync-profile.ts';
import { GEMS, gemProfile } from '../chunk/sync-profile/test-support.ts';
import type { Gem } from '../chunk/sync-profile/test-support.ts';
import { bindProfile, SYNC_PROFILES } from '../compose-chunk.ts';
import type { ProfileRegistry } from '../compose-chunk.ts';
import type { SyncCommandDependencies } from '../sync-batch.ts';
import { CONTACT, dependenciesFor, LEAGUE } from '../sync-batch/test-support.ts';
import type { Setup } from '../sync-batch/test-support.ts';
import { SEARCH_LANE, tradeSearchUrl } from '../trade/endpoints.ts';
import { USER_AGENT_ENV_VAR } from '../trade/user-agent.ts';
import { SYNC_PROFILE_ENV_VAR, SYNC_PROFILE_PATHS } from './profile-selection.ts';
import type { SyncProfileName } from './profile-selection.ts';

export const RARE_PATHS = SYNC_PROFILE_PATHS['rare-jewels'];
export const CRAFTING_PATHS = SYNC_PROFILE_PATHS['crafting-bases'];

/** Each direction of a switch: the active profile, then the other one. */
export const DIRECTIONS: readonly (readonly [SyncProfileName, SyncProfileName])[] = [
  ['crafting-bases', 'rare-jewels'],
  ['rare-jewels', 'crafting-bases'],
];

/** A small stand-in with the files of the rare jewels, and one real pricing search per entry. */
export function rareProfile(overrides: Partial<SyncProfile<Gem>> = {}): SyncProfile<Gem> {
  return gemProfile({
    paths: RARE_PATHS,
    createStep:
      ({ client, league }) =>
      async () => {
        await client.send({
          method: 'POST',
          url: tradeSearchUrl(league),
          body: '{}',
          lane: SEARCH_LANE,
          cookieEligible: true,
        });
        return { kind: 'completed' };
      },
    ...overrides,
  });
}

export const registryWith = (profile: SyncProfile<Gem> = rareProfile()): ProfileRegistry => ({
  ...SYNC_PROFILES,
  'rare-jewels': bindProfile(profile),
});

export function progressText(fields: Record<string, unknown> = {}): string {
  return JSON.stringify({ schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION, completed: [], ...fields });
}

export const environmentFor = (name: string | undefined): Record<string, string | undefined> => ({
  [USER_AGENT_ENV_VAR]: CONTACT,
  [SYNC_PROFILE_ENV_VAR]: name,
});

/** `sync:batch` under `name`, with both workloads present and the runner's log lines kept. */
export function batchUnder(name: SyncProfileName, setup: Setup = {}) {
  const logs: string[] = [];
  const built = dependenciesFor(LEAGUE, {
    ...setup,
    env: { ...environmentFor(name), ...setup.env },
    seeded: { [RARE_PATHS.tracked]: { contents: JSON.stringify(GEMS) }, ...setup.seeded },
  });
  const dependencies: SyncCommandDependencies = {
    ...built.deps,
    profiles: registryWith(),
    log: (line) => {
      logs.push(line);
    },
  };
  return { ...built, deps: dependencies, logs };
}

/** Records each call that changes the filesystem, the lock's exclusive create included. */
export function recordingChanges(fs: FakeFilesystemPort): { readonly fs: FilesystemPort; readonly changes: string[] } {
  const changes: string[] = [];
  return {
    changes,
    fs: {
      ...fs,
      writeTextFile: (path, contents) => {
        changes.push(path);
        return fs.writeTextFile(path, contents);
      },
      createExclusive: (path, contents) => {
        changes.push(path);
        return fs.createExclusive(path, contents);
      },
      deleteFile: (path) => {
        changes.push(path);
        return fs.deleteFile(path);
      },
    },
  };
}
