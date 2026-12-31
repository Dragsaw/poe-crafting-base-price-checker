import type { FilesystemPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { syncCommand } from '../sync-batch.ts';
import { LOCAL_POLL_MS, syncSessionCommand } from '../sync.ts';
import { lines, sessionFor } from '../sync/test-support.ts';
import { SYNC_PROFILE_PATHS } from './profile-selection.ts';
import { batchUnder, DIRECTIONS, progressText, RARE_PATHS } from './test-support.ts';

const INPUT_WAIT = 'pnpm sync: waiting for an input file under data/ to change (a refused input or a league mismatch)';
const READ_ERROR = 'EIO: i/o error, read';

/** `fs`, whose reads of `path` fail while `isFailing` holds. */
function failingReads(fs: FilesystemPort, path: string, isFailing: () => boolean = () => true): FilesystemPort {
  return {
    ...fs,
    readTextFile: (read) =>
      read === path && isFailing() ? Promise.reject(new Error(READ_ERROR)) : fs.readTextFile(read),
  };
}

describe('a session with the setting unset beside a broken progress file of the rare jewels (E01-REQ-09, AD-46)', () => {
  it('a repair of an invalid file: the session resumes at its next poll', async () => {
    const { deps, fs, http, out, err, sleeps } = sessionFor({
      seeded: { [RARE_PATHS.progress]: { contents: '{not json' } },
      stopAfter: 2,
    });
    const requestsAtSleep: number[] = [];

    const code = await syncSessionCommand({
      ...deps,
      sleep: async (ms, signal) => {
        await deps.sleep(ms, signal);
        requestsAtSleep.push(http.requests.length);
        if (sleeps.length === 3) {
          fs.setFile(RARE_PATHS.progress, { contents: progressText(), modifiedAt: '2026-09-26T12:00:15.000Z' });
        }
      },
    });

    expect(code).toBe(0);
    expect(err).toEqual([expect.stringContaining(`${RARE_PATHS.progress}: `)]);
    expect(lines(out)[0]).toBe(INPUT_WAIT);
    expect(lines(out)[1]).toMatch(/^pnpm sync: completed/);
    expect(sleeps.slice(0, 3)).toEqual([LOCAL_POLL_MS, LOCAL_POLL_MS, LOCAL_POLL_MS]);
    expect(requestsAtSleep.slice(0, 3)).toEqual([0, 0, 0]);
    expect(http.requests.length).toBeGreaterThan(0);
  });

  it('a read error that passes: the session tries again without an edit', async () => {
    const { deps, fs, out, err, sleeps } = sessionFor({ stopAfter: 2 });

    await syncSessionCommand({ ...deps, fs: failingReads(fs, RARE_PATHS.progress, () => sleeps.length === 0) });

    expect(err).toEqual([expect.stringContaining(`${RARE_PATHS.progress}: ${READ_ERROR}`)]);
    expect(lines(out)).not.toContain(INPUT_WAIT);
    expect(lines(out)).toContainEqual(expect.stringMatching(/^pnpm sync: completed/));
  });
});

describe.each(DIRECTIONS)('a %s run beside the files of %s (E01-REQ-09)', (own, other) => {
  it.each([SYNC_PROFILE_PATHS[own].progress, SYNC_PROFILE_PATHS[other].progress])(
    'a read error on %s: the error names the file, no request',
    async (progress) => {
      const { deps, fs, http, err } = batchUnder(own);

      expect(await syncCommand({ ...deps, fs: failingReads(fs, progress) })).toBe(1);

      expect(err).toEqual([expect.stringContaining(`${progress}: ${READ_ERROR}`)]);
      expect(http.requests).toEqual([]);
    },
  );
});
