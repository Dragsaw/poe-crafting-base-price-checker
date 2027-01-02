import { describe, expect, it } from 'vitest';

import { timeoutError } from '../../pricing/price-entry.test-support.ts';
import { DIRECTIONS } from '../../rare-jewels/test-support.ts';
import { countOf, HOUR_MS, HTML, keyAt, LIMITS, listOf, runSession, status } from './test-support.ts';
import type { Answer } from './test-support.ts';

const BAD = 1;
const PASSES = 3;

const FAILURES: readonly { readonly label: string; readonly answer: Answer; readonly perPass: number; readonly isRecorded: boolean }[] = [
  { label: 'a 400', answer: status(400), perPass: 1, isRecorded: true },
  { label: 'a 503 with no headers', answer: status(503), perPass: 2, isRecorded: false },
  { label: 'a timeout', answer: timeoutError(), perPass: 2, isRecorded: false },
  { label: 'a 503 with rate-limit headers', answer: status(503, LIMITS), perPass: 2, isRecorded: false },
  { label: 'a 200 with a page', answer: HTML, perPass: 1, isRecorded: true },
  { label: 'another error', answer: new Error('boom'), perPass: 2, isRecorded: true },
];

describe.each(DIRECTIONS)('%s: one entry that always fails (AD-9)', (name) => {
  describe.each([true, false])('with prices: %s', (isPriced) => {
    it.each(FAILURES)('$label: the others are priced in each pass', async ({ answer, perPass, isRecorded }) => {
      const list = listOf(name, 5, { isPriced });
      const bad = keyAt(list.keys, BAD);

      const run = await runSession(list, {
        answer: (key) => (key === bad ? answer : undefined),
        isEnd: ({ passes }) => passes >= PASSES,
      });

      for (const key of list.keys) {
        expect(countOf(run.searched, key)).toBe(PASSES * (key === bad ? perPass : 1));
      }
      expect(run.pauses).toEqual([]);
      // A request with no answer leaves no record (AD-9).
      expect(run.report.includes('run-failure')).toBe(isRecorded);
    });
  });

  it('one 405: the entry waits for the next pass, and is priced there', async () => {
    const list = listOf(name, 4, { isPriced: false });
    const bad = keyAt(list.keys, 0);

    const run = await runSession(list, {
      answer: (_key, { nth }) => (nth === 1 ? status(405) : undefined),
      isEnd: ({ searches }) => searches.length >= 8,
    });

    expect(run.searched[0]).toBe(bad);
    expect(countOf(run.searched.slice(0, 4), bad)).toBe(1);
    expect(run.searches.slice(4).filter(({ key }) => key === bad)).toEqual([expect.objectContaining({ isFailed: false })]);
    expect(run.gaps[0]).toBe(36 + 1);
    expect(run.lines.filter((line) => line.includes('(one entry failed)'))).toHaveLength(1);
    expect(run.pauses).toEqual([]);
  });

});

// The list of the rare jewels has no pinned entries.
describe('a pinned entry that always fails (AD-9)', () => {
  it.each([400, 503])('%i: tried again after its maximum age, and never done', async (code) => {
    const list = listOf('crafting-bases', 5, { isPriced: true, pinned: [0] });
    const pinned = keyAt(list.keys, 0);

    const run = await runSession(list, {
      argv: ['--pinned-max-age', '1'],
      answerMs: 600_000,
      answer: (key) => (key === pinned ? status(code) : undefined),
      isEnd: ({ searches }) => searches.length >= 24,
    });

    const attempts = run.searches.filter(({ key }) => key === pinned).map(({ at }) => at);
    expect(attempts.length).toBeGreaterThanOrEqual(3);
    for (const [index, at] of attempts.slice(1).entries()) {
      expect(at - (attempts[index] ?? 0)).toBeGreaterThan(HOUR_MS);
    }
    for (const key of list.keys.slice(1)) {
      expect(countOf(run.searched, key)).toBeGreaterThanOrEqual(4);
    }
    expect(run.saves.flatMap(({ completed }) => completed)).not.toContain(pinned);
    expect(run.pauses).toEqual([]);
  });
});
