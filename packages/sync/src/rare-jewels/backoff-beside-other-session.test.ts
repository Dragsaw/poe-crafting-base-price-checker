import { expect, it } from 'vitest';

import { LOCAL_POLL_MS, syncSessionCommand } from '../sync.ts';
import { lines, sessionFor } from '../sync/test-support.ts';
import { GEMS } from '../chunk/sync-profile/test-support.ts';
import { TRADE_LEAGUES_URL } from '../trade/endpoints.ts';
import { SYNC_PROFILE_PATHS } from './profile-selection.ts';
import { DIRECTIONS, environmentFor, progressText, RARE_PATHS, registryWith } from './test-support.ts';

const COLD_BACKOFF_MS = 36_000;
const BACKOFF_LINE =
  'pnpm sync: waiting for an input file under data/ to change (an unexpected failure, at most until 2026-09-26T12:00:36.000Z)';
/** A 200 that is no answer, with no limit headers: a throw with a timed backoff. */
const HTML = { status: 200, headers: {}, body: '<html></html>' };

function sessionUnder(name: keyof typeof SYNC_PROFILE_PATHS) {
  const session = sessionFor({
    env: environmentFor(name),
    seeded: { [RARE_PATHS.tracked]: { contents: JSON.stringify(GEMS) } },
    fixtures: { [`GET ${TRADE_LEAGUES_URL}`]: HTML },
    stopAfter: 2,
  });
  /** Runs the session and edits `path` in each poll. */
  const runEditing = (path: string, contents: string): Promise<number> =>
    syncSessionCommand({
      ...session.deps,
      profiles: registryWith(),
      sleep: async (ms, signal) => {
        await session.deps.sleep(ms, signal);
        session.fs.setFile(path, { contents, modifiedAt: session.clock.now() });
      },
    });
  return { ...session, runEditing };
}

const total = (sleeps: readonly number[]): number => sleeps.reduce((sum, ms) => sum + ms, 0);

it.each(DIRECTIONS)('a %s session keeps its backoff while a session of %s writes its progress (AD-46)', async (own, other) => {
  const { runEditing, out, sleeps, http } = sessionUnder(own);

  await runEditing(SYNC_PROFILE_PATHS[other].progress, progressText());

  expect(lines(out)).toContain(BACKOFF_LINE);
  expect(total(sleeps)).toBe(COLD_BACKOFF_MS);
  expect(http.requests).toHaveLength(2);
});

it.each(DIRECTIONS)('a %s session still ends its backoff on an edit of its own list, beside %s', async (own) => {
  const { runEditing, fs, sleeps } = sessionUnder(own);
  const { tracked } = SYNC_PROFILE_PATHS[own];

  await runEditing(tracked, (await fs.readTextFile(tracked)) ?? '');

  expect(sleeps).toEqual([LOCAL_POLL_MS]);
});
