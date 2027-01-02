import { canonicalKey } from '@poe/contracts';
import type { HttpResponse } from '@poe/contracts';
import { expect, it } from 'vitest';

import { SYNC_PROFILE_PATHS } from '../rare-jewels/profile-selection.ts';
import { DIRECTIONS, environmentFor } from '../rare-jewels/test-support.ts';
import { A, keyOf, RARE_SEEDS } from '../rare-jewels/triples.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor, ENTRY, LEAGUE } from './test-support.ts';

const FIRST_KEY = { 'crafting-bases': canonicalKey(ENTRY), 'rare-jewels': keyOf(A) };

async function batchOf(name: keyof typeof FIRST_KEY, search: HttpResponse) {
  const { deps, fs, http } = dependenciesFor(LEAGUE, { env: environmentFor(name), seeded: RARE_SEEDS, answers: { search } });
  const exitCode = await syncCommand(deps);
  const progress = JSON.parse((await fs.readTextFile(SYNC_PROFILE_PATHS[name].progress)) ?? '{}') as object;
  return { exitCode, progress, searches: http.requests.filter(({ method }) => method === 'POST') };
}

it.each(DIRECTIONS)('%s: a 400 ends the batch with exit 1, a pause of 6 h, and its entry done (AD-9)', async (name) => {
  const { exitCode, progress, searches } = await batchOf(name, { status: 400, headers: {}, body: '' });

  expect(exitCode).toBe(1);
  expect(searches).toHaveLength(1);
  expect(progress).toMatchObject({ completed: [FIRST_KEY[name]], notBefore: '2026-09-26T18:00:00.000Z' });
});

it.each(DIRECTIONS)('%s: an unreadable answer leaves its entry open and sets no pause', async (name) => {
  const { exitCode, progress } = await batchOf(name, { status: 200, headers: {}, body: '<html></html>' });

  expect(exitCode).toBe(1);
  expect(progress).toMatchObject({ completed: [] });
  expect(progress).not.toHaveProperty('notBefore');
});
