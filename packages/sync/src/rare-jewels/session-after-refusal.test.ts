import { expect, it } from 'vitest';

import { WEIGHTS_PATH } from '../catalogue/weights-ids.ts';
import { CrossFileGateError } from '../chunk/cross-file-gate.ts';
import { syncSessionCommand } from '../sync.ts';
import { isRefusal } from '../sync/session-state.ts';
import { lines, sessionFor } from '../sync/test-support.ts';
import { RARE_JEWELS_PROFILE } from './profile.ts';
import { CRAFTING_PATHS, environmentFor } from './test-support.ts';
import { P1, P2, PRICED_ANSWERS, RARE_SEEDS, ROOT_SEEDS, rubyWeightsText, searchedKeys } from './triples.test-support.ts';

const POLLS_BEFORE_EDIT = 5;

it('an illegal triple: the session waits for an edit without a request, then prices (E03-REQ-08)', async () => {
  const illegal = rubyWeightsText({ grouped: [P1, P2] });
  const { deps, fs, http, out, err } = sessionFor({
    env: environmentFor('rare-jewels'),
    stopAfter: 2,
    fixtures: PRICED_ANSWERS,
    seeded: { ...ROOT_SEEDS, ...RARE_SEEDS, [WEIGHTS_PATH]: { contents: illegal, modifiedAt: '2026-09-26T11:00:00.000Z' } },
  });
  const rootFiles = (): Promise<(string | undefined)[]> =>
    Promise.all([CRAFTING_PATHS.tracked, ...Object.keys(ROOT_SEEDS)].map((file) => fs.readTextFile(file)));
  const rootBefore = await rootFiles();
  let polls = 0;
  let requestsBeforeEdit: number | undefined;

  await syncSessionCommand({
    ...deps,
    sleep: async (ms, signal) => {
      await deps.sleep(ms, signal);
      polls += 1;
      if (polls !== POLLS_BEFORE_EDIT) {
        return;
      }
      requestsBeforeEdit = http.requests.length;
      fs.setFile(WEIGHTS_PATH, { contents: rubyWeightsText(), modifiedAt: '2026-09-26T12:30:00.000Z' });
    },
  });

  expect(isRefusal(new CrossFileGateError([]), RARE_JEWELS_PROFILE)).toBe(true);
  // One refusal, and a wait with no `until`: no retry on backoff.
  expect(err).toEqual([expect.stringContaining('rare-jewel-mod-group')]);
  expect(lines(out)[0]).toBe(
    'pnpm sync: waiting for an input file under data/ to change (a refused input or a league mismatch)',
  );
  expect(requestsBeforeEdit).toBe(0);
  expect(searchedKeys(http.requests)).toHaveLength(1);
  expect(lines(out)[1]).toContain('1 completed');
  expect(rootBefore).not.toContain(undefined);
  expect(await rootFiles()).toEqual(rootBefore);
});
