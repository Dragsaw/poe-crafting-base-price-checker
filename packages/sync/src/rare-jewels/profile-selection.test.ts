import { createFakeClockPort, createFakeFilesystemPort } from '@poe/contracts';
import type { FakeFilesystemPort, FilesystemPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { authStatusCommand } from '../auth-status/auth-status.ts';
import { CRAFTING_BASES_PROFILE } from '../chunk/sync-profile.ts';
import { bindProfile, SYNC_PROFILES } from '../compose-chunk.ts';
import type { ProfileRegistry } from '../compose-chunk.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor, LEAGUE, NOW } from '../sync-batch/test-support.ts';
import { syncSessionCommand } from '../sync.ts';
import { sessionFor } from '../sync/test-support.ts';
import {
  otherProgressPaths,
  parseSyncProfileName,
  SYNC_PROFILE_ENV_VAR,
  SYNC_PROFILE_PATHS,
} from './profile-selection.ts';
import { CRAFTING_PATHS, environmentFor, RARE_PATHS, rareProfile, registryWith } from './test-support.ts';

/** Records each call that changes the filesystem, the lock's exclusive create included. */
function recordingChanges(fs: FakeFilesystemPort): { readonly fs: FilesystemPort; readonly changes: string[] } {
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

interface Refused {
  readonly code: number;
  readonly err: readonly string[];
  readonly requests: number;
  readonly changes: readonly string[];
}

async function sessionUnder(name: string, profiles?: ProfileRegistry): Promise<Refused> {
  const { deps, fs, http, err } = sessionFor({ env: environmentFor(name) });
  const recorded = recordingChanges(fs);
  const code = await syncSessionCommand({ ...deps, fs: recorded.fs, ...(profiles && { profiles }) });
  return { code, err, requests: http.requests.length, changes: recorded.changes };
}

async function batchCommandUnder(name: string, profiles?: ProfileRegistry): Promise<Refused> {
  const { deps, fs, http, err } = dependenciesFor(LEAGUE, { env: environmentFor(name) });
  const recorded = recordingChanges(fs);
  const code = await syncCommand({ ...deps, fs: recorded.fs, ...(profiles && { profiles }) });
  return { code, err, requests: http.requests.length, changes: recorded.changes };
}

async function statusUnder(name: string): Promise<Refused> {
  const errors: string[] = [];
  const recorded = recordingChanges(createFakeFilesystemPort());
  const code = await authStatusCommand({
    fs: recorded.fs,
    clock: createFakeClockPort(NOW),
    env: environmentFor(name),
    stdout: () => {},
    stderr: (line) => {
      errors.push(line);
    },
  });
  return { code, err: errors, requests: 0, changes: recorded.changes };
}

const mistyped = (file: 'tracked' | 'dataset' | 'report' | 'progress'): ProfileRegistry =>
  registryWith(rareProfile({ paths: { ...RARE_PATHS, [file]: `data/rare-jewel/${file}.json` } }));

describe('the profile parser (E01-REQ-04)', () => {
  it.each([undefined, '', ' ', 'crafting-bases'])('%j selects the crafting bases', (value) => {
    expect(parseSyncProfileName(environmentFor(value))).toEqual({ ok: true, name: 'crafting-bases' });
  });

  it('accepts the rare jewels', () => {
    expect(parseSyncProfileName(environmentFor('rare-jewels'))).toEqual({ ok: true, name: 'rare-jewels' });
  });

  it.each(['Rare-Jewels', 'x', 'toString', ' rare-jewels', 'rare-jewels '])('refuses %j and does not echo it', (value) => {
    const parsed = parseSyncProfileName(environmentFor(value));

    expect(parsed).toEqual({
      ok: false,
      message:
        'POE_SYNC_PROFILE has an unknown value. The allowed values are crafting-bases and rare-jewels. ' +
        'Use no spaces around the value.',
    });
  });
});

describe('the path map (E01-REQ-05, INV-13, INV-14)', () => {
  it('gives each profile four files of its own and both the one lock', () => {
    const { lock: craftingLock, ...crafting } = CRAFTING_PATHS;
    const { lock: rareLock, ...rare } = RARE_PATHS;

    expect(crafting).toEqual({
      tracked: 'data/tracked.json',
      dataset: 'data/dataset.json',
      report: 'data/sync-report.json',
      progress: 'data/sync-progress.json',
    });
    expect(rare).toEqual({
      tracked: 'data/rare-jewels/tracked.json',
      dataset: 'data/rare-jewels/dataset.json',
      report: 'data/rare-jewels/sync-report.json',
      progress: 'data/rare-jewels/sync-progress.json',
    });
    expect([craftingLock, rareLock]).toEqual(['data/sync.lock', 'data/sync.lock']);
  });

  it('each registered descriptor has the paths of its name', () => {
    const registry: ProfileRegistry = SYNC_PROFILES;
    const registered = (['crafting-bases', 'rare-jewels'] as const).filter((name) => registry[name] !== undefined);

    expect(registered).toContain('crafting-bases');
    for (const name of registered) {
      expect(SYNC_PROFILE_PATHS[name]).toEqual({ ...registry[name]?.files.paths, lock: 'data/sync.lock' });
    }
  });

  it('the other progress file is the one of the other profile, and none for a path outside the map', () => {
    expect(otherProgressPaths(CRAFTING_PATHS.progress)).toEqual([RARE_PATHS.progress]);
    expect(otherProgressPaths(RARE_PATHS.progress)).toEqual([CRAFTING_PATHS.progress]);
    expect(otherProgressPaths('data/gems/sync-progress.json')).toEqual([]);
  });
});

describe('a refused profile (E01-REQ-04, INV-13)', () => {
  it.each([
    ['sync', sessionUnder],
    ['sync:batch', batchCommandUnder],
    ['sync:auth-status', statusUnder],
  ])('an unknown value on %s: exit 1, the allowed values, no lock, no request', async (_command, runUnder) => {
    const { code, err, requests, changes } = await runUnder('secret-on-the-wrong-line');

    expect(code).toBe(1);
    expect(err).toEqual([expect.stringContaining('crafting-bases and rare-jewels')]);
    expect(err[0]).toContain(SYNC_PROFILE_ENV_VAR);
    expect(err[0]).not.toContain('secret-on-the-wrong-line');
    expect(requests).toBe(0);
    expect(changes).toEqual([]);
  });

  it.each([
    ['sync', sessionUnder],
    ['sync:batch', batchCommandUnder],
  ])('a profile with no descriptor on %s: exit 1, the profile named, nothing touched', async (_command, runUnder) => {
    const { code, err, requests, changes } = await runUnder('rare-jewels');

    expect(code).toBe(1);
    expect(err).toEqual([expect.stringContaining('selects rare-jewels')]);
    expect(requests).toBe(0);
    expect(changes).toEqual([]);
  });

  describe.each([
    ['sync', sessionUnder],
    ['sync:batch', batchCommandUnder],
  ])('a descriptor with the wrong paths on %s (INV-7, INV-13)', (_command, runUnder) => {
    it.each([
      ['every path of the crafting bases', { ...SYNC_PROFILES, 'rare-jewels': bindProfile(CRAFTING_BASES_PROFILE) }],
      ['a mistyped tracked path', mistyped('tracked')],
      ['a mistyped dataset path', mistyped('dataset')],
      ['a mistyped report path', mistyped('report')],
      ['a mistyped progress path', mistyped('progress')],
    ])('%s: exit 1, the profile named, nothing touched', async (_label, profiles) => {
      const { code, err, requests, changes } = await runUnder('rare-jewels', profiles);

      expect(code).toBe(1);
      expect(err).toEqual([expect.stringContaining(`${SYNC_PROFILE_ENV_VAR} selects rare-jewels`)]);
      expect(requests).toBe(0);
      expect(changes).toEqual([]);
    });
  });
});
