import { describe, expect, it } from 'vitest';

import { DIRECTIONS } from '../../rare-jewels/test-support.ts';
import { listOf } from './lists.test-support.ts';
import { keyAt, runSession, status } from './test-support.ts';
import type { Answer } from './test-support.ts';

/** Each search gets its usual answer. */
const noRefusal: Answer = undefined;

describe.each(DIRECTIONS)('%s: a restart between two failures (AD-9)', (name) => {
  it.each([
    ['one 400', 1, status(400)],
    ['two 400', 2, status(400)],
    ['one 503', 1, status(503)],
  ] as const)('after %s: the new process ends the pass', async (_label, count, refusal) => {
    const list = listOf(name, 8, { isPriced: true });
    const bad = new Set(list.keys.slice(0, 2));
    const answer = (key: string): Answer => (bad.has(key) ? refusal : undefined);
    const first = await runSession(list, { answer, isEnd: ({ searches }) => searches.length >= count });

    const next = await runSession(list, { answer, resumed: first.resumed, isEnd: ({ passes }) => passes >= 2 });

    for (const key of list.keys.slice(2)) {
      expect(next.searched).toContain(key);
    }
    expect(next.pauses).toEqual([]);
  });

  it('the pause of a safety stop holds in the new process, and its entries are open', async () => {
    const list = listOf(name, 8, { isPriced: true });
    const first = await runSession(list, { answer: () => status(405), isEnd: ({ searches }) => searches.length >= 3 });
    const until = first.pauses[0] ?? 0;
    expect(until).toBeGreaterThan(first.resumed.at);

    const next = await runSession(list, { answer: () => noRefusal, resumed: first.resumed, isEnd: ({ passes }) => passes >= 1 });

    expect(next.searches[0]?.at).toBeGreaterThanOrEqual(until);
    expect(new Set(next.searched.slice(0, 8))).toEqual(new Set(list.keys));
    expect(next.searched[0]).toBe(keyAt(list.keys, 2));
  });
});
