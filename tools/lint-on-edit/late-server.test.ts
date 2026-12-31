import { describe, expect, it } from 'vitest';

import { askLateServer } from './late-server.ts';

describe('askLateServer', () => {
  const LATE = { code: 1, stdout: '', stderr: 'eslint_d: Failed to start daemon – Error: Timed out waiting for config\n' };

  /** Answers with each result in turn, then with the last one again. */
  async function ask(...results: (typeof LATE)[]): Promise<{ calls: number; result: typeof LATE | undefined }> {
    let calls = 0;
    const result = await askLateServer(() => Promise.resolve(results[Math.min(calls++, results.length - 1)] ?? LATE), 0);
    return { calls, result };
  }

  it('asks again while the server starts, and returns the answer of the server', async () => {
    const clean = { code: 0, stdout: '', stderr: '' };
    expect(await ask(LATE, LATE, clean)).toEqual({ calls: 3, result: clean });
  });

  it('reports a server that never starts', async () => {
    expect(await ask(LATE)).toEqual({ calls: 4, result: LATE });
  });

  it('asks once when the server answers with a finding', async () => {
    const finding = { code: 1, stdout: 'a.ts: eqeqeq', stderr: '' };
    expect(await ask(finding)).toEqual({ calls: 1, result: finding });
  });
});
