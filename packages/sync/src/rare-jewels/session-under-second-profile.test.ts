import { DatasetFileSchema, SUPPORTED_SCHEMA_VERSION } from '@poe/contracts';
import type { FakeFilesystemPort } from '@poe/contracts';
import { expect, it } from 'vitest';

import type { ChunkStep } from '../chunk/run-chunk.ts';
import { datasetText } from '../chunk/run-chunk/test-support.ts';
import { GEMS } from '../chunk/sync-profile/test-support.ts';
import type { Gem } from '../chunk/sync-profile/test-support.ts';
import { LOCAL_POLL_MS, syncSessionCommand } from '../sync.ts';
import { lines, NOW, sessionFor } from '../sync/test-support.ts';
import { CRAFTING_PATHS, environmentFor, progressText, RARE_PATHS, rareProfile, registryWith } from './test-support.ts';

const ROOT_PATHS = [CRAFTING_PATHS.tracked, CRAFTING_PATHS.dataset, CRAFTING_PATHS.report, CRAFTING_PATHS.progress];
const PAUSE_MS = 60_000;

const ROOT_REPORT = JSON.stringify({
  schemaVersion: SUPPORTED_SCHEMA_VERSION,
  runStartedAt: NOW,
  figures: {
    requestsBySource: { 'tracked-list': 3, 'league-validation': 1, 'session-probe': 0 },
    notReachedCount: 0,
  },
  records: [],
});

const readAll = (fs: FakeFilesystemPort): Promise<(string | undefined)[]> =>
  Promise.all(ROOT_PATHS.map((path) => fs.readTextFile(path)));

it('a pnpm sync session under a second descriptor uses only its own files (E01-REQ-05, INV-13)', async () => {
  const priced: string[] = [];
  const step: ChunkStep<Gem> = (gem) => {
    priced.push(gem.name);
    return Promise.resolve(
      gem.name === 'a'
        ? { kind: 'yielded', retryAfterMs: PAUSE_MS }
        : {
            kind: 'completed',
            entry: { entryKey: `gem:${gem.name}`, price: { state: 'no-listings' }, lastAttemptedAt: NOW },
          },
    );
  };
  // The lists start with an own tracked file that the profile refuses.
  const { deps, fs, out, err, sleeps } = sessionFor({
    env: environmentFor('rare-jewels'),
    stopAfter: 5,
    seeded: {
      [RARE_PATHS.tracked]: { contents: '{}', modifiedAt: NOW },
      [CRAFTING_PATHS.dataset]: { contents: datasetText([]) },
      [CRAFTING_PATHS.report]: { contents: ROOT_REPORT },
      [CRAFTING_PATHS.progress]: { contents: progressText() },
    },
  });
  const rootBefore = await readAll(fs);
  const rootTracked = rootBefore[0] ?? '';
  const edits = [
    () => {
      fs.setFile(CRAFTING_PATHS.tracked, { contents: rootTracked, modifiedAt: '2026-09-26T12:00:01.000Z' });
    },
    () => {
      fs.setFile(RARE_PATHS.tracked, { contents: JSON.stringify(GEMS), modifiedAt: '2026-09-26T12:00:02.000Z' });
    },
  ];

  const code = await syncSessionCommand({
    ...deps,
    profiles: registryWith(rareProfile({ createStep: () => step })),
    sleep: async (ms, signal) => {
      await deps.sleep(ms, signal);
      edits.shift()?.();
    },
  });

  expect(code).toBe(0);
  // One refusal, then a wait that the root edit does not end and the own edit does.
  expect(err).toEqual([expect.stringContaining(`${RARE_PATHS.tracked}: invalid`)]);
  // The own tracked file is an input of the active profile, so its refusal is no backoff (AD-46).
  expect(lines(out)).toContain(
    'pnpm sync: waiting for an input file under data/ to change (a refused input or a league mismatch)',
  );
  expect(sleeps.slice(0, 2)).toEqual([LOCAL_POLL_MS, LOCAL_POLL_MS]);
  expect(priced).toEqual(['b', 'c', 'a', 'a']);
  // The 429 wait ends at the `notBefore` of its own progress file.
  const pausedUntil = new Date(Date.parse(NOW) + 2 * LOCAL_POLL_MS + PAUSE_MS).toISOString();
  expect(lines(out)).toContain(`pnpm sync: waiting until ${pausedUntil} (a 429)`);
  expect(await fs.readTextFile(RARE_PATHS.progress)).toContain('"notBefore"');
  const dataset = DatasetFileSchema.parse(JSON.parse((await fs.readTextFile(RARE_PATHS.dataset)) ?? ''));
  expect(dataset.entries.map((entry) => entry.entryKey)).toEqual(expect.arrayContaining(['gem:b', 'gem:c']));
  expect(await fs.exists(RARE_PATHS.report)).toBe(true);
  expect(await readAll(fs)).toEqual(rootBefore);
});

it('a pnpm sync session obeys a pause that its own progress file already holds', async () => {
  const until = '2026-09-26T13:00:00.000Z';
  const { deps, http, out } = sessionFor({
    env: environmentFor('rare-jewels'),
    seeded: {
      [RARE_PATHS.tracked]: { contents: JSON.stringify(GEMS) },
      [RARE_PATHS.progress]: { contents: progressText({ notBefore: until }) },
    },
  });

  expect(await syncSessionCommand({ ...deps, profiles: registryWith() })).toBe(0);

  expect(lines(out)[0]).toBe(`pnpm sync: deferred until ${until}, 0 completed`);
  expect(http.requests).toEqual([]);
});
