import { createFakeClockPort, createFakeFilesystemPort, SYNC_PROGRESS_SCHEMA_VERSION } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { authStatusCommand } from '../../auth-status/auth-status.ts';
import { CrossFileGateError } from '../cross-file-gate.ts';
import { TRACKED_PATH } from '../run-chunk.ts';
import { NOW, SEVEN_HOURS_AGO } from '../run-chunk/test-support.ts';
import { gemProfile, GemRefusalError, PATHS, ROOT_FILES } from './test-support.ts';
import { DataFileError } from '../../load-data-file.ts';
import { zeroRequests } from '../../request-counter.ts';
import { JSON_NULL } from '../../test-support/json-null.ts';
import { INPUT_PATHS, inputSignature, pendingNotBefore } from '../../sync/session-inputs.ts';
import { INITIAL_SESSION_STATE, isRefusal, nextState, nextWait } from '../../sync/session-state.ts';
import { runWait } from '../../sync/session-wait.ts';

describe('the session under a second descriptor (E01-REQ-08)', () => {
  const profile = gemProfile();
  const COLD = { now: NOW, freshReading: false, evenIntervalMs: 36_000 };

  it('a refusal is a class that the active descriptor names', () => {
    const refusal = new GemRefusalError('an illegal gem');
    expect(isRefusal(refusal, profile)).toBe(true);
    expect(isRefusal(refusal)).toBe(false);
    const crossFile = new CrossFileGateError([]);
    expect(isRefusal(crossFile, profile)).toBe(false);
    expect(isRefusal(crossFile)).toBe(true);
  });

  it('a refused tracked file counts only for its own descriptor', () => {
    const own = new DataFileError(PATHS.tracked, 'invalid', 'invalid');
    expect(isRefusal(own, profile)).toBe(true);
    expect(isRefusal(own)).toBe(false);
    expect(isRefusal(new DataFileError(TRACKED_PATH, 'invalid', 'invalid'), profile)).toBe(false);
    expect(isRefusal(new DataFileError('data/config.json', 'invalid', 'invalid'), profile)).toBe(true);
  });

  it('a refusal waits for an input change and adds no backoff', () => {
    const result = { kind: 'error', error: new GemRefusalError('an illegal gem') } as const;
    const iteration = { signature: 's', before: zeroRequests() };

    expect(nextWait(result, INITIAL_SESSION_STATE, { ...COLD, profile })).not.toHaveProperty('until');
    expect(nextWait(result, INITIAL_SESSION_STATE, COLD)).toHaveProperty('until');
    expect(nextState(INITIAL_SESSION_STATE, result, { ...COLD, profile }, iteration).backoffCount).toBe(0);
    expect(nextState(INITIAL_SESSION_STATE, result, COLD, iteration).backoffCount).toBe(1);
  });

  it('the signature holds its tracked file and the shared inputs, not the root tracked file', async () => {
    const signature = await inputSignature(createFakeFilesystemPort(), profile);

    const parts: unknown = JSON.parse(signature);
    // The gem profile is outside the path map, so no other profile's progress is an input of it.
    const rootOnly = new Set([TRACKED_PATH, 'data/rare-jewels/sync-progress.json']);
    const shared = INPUT_PATHS.filter((path) => !rootOnly.has(path));
    expect(parts).toEqual([PATHS.tracked, ...shared].map((path) => [path, false, JSON_NULL]));
  });

  it.each([
    { kind: 'input-change', reason: 'a refused input' },
    { kind: 'until', until: '2026-09-26T13:00:00.000Z', reason: 'a rejected request', orInputChange: true },
  ] as const)('a wait of kind $kind ends on a change of its tracked file, and not of the root one', async (wait) => {
    const fs = createFakeFilesystemPort({ ...ROOT_FILES, [PATHS.tracked]: { contents: '[]', modifiedAt: SEVEN_HOURS_AGO } });
    const signature = await inputSignature(fs, profile);
    let pauses = 0;
    const edits = [TRACKED_PATH, PATHS.tracked];

    await runWait(
      wait,
      {
        fs,
        clock: createFakeClockPort(NOW),
        signal: new AbortController().signal,
        profile,
        sleep: async () => {
          const path = edits[pauses];
          pauses += 1;
          if (path === undefined) {
            throw new Error('the wait did not end on the edit');
          }
          await fs.deleteFile(path);
        },
      },
      signature,
    );

    expect(pauses).toBe(2);
  });

  it('the pause and the hold-off come from its progress file', async () => {
    const until = '2026-09-26T13:00:00.000Z';
    const contents = JSON.stringify({
      schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION,
      completed: [],
      notBefore: until,
      authHoldOffUntil: until,
    });
    const fs = createFakeFilesystemPort({ [PATHS.progress]: { contents } });
    const lines: string[] = [];
    const dependencies = {
      fs,
      clock: createFakeClockPort(NOW),
      env: {},
      stdout: (line: string) => {
        lines.push(line);
      },
    };

    expect(await pendingNotBefore(fs, NOW, profile)).toBe(until);
    expect(await pendingNotBefore(fs, NOW)).toBeUndefined();
    await authStatusCommand({ ...dependencies, profile });
    await authStatusCommand(dependencies);
    const holdOffs = lines.filter((line) => line.includes('hold-off:'));
    expect(holdOffs).toEqual([
      expect.stringContaining(`hold-off: until ${until}`),
      expect.stringContaining('hold-off: none'),
    ]);
  });
});
