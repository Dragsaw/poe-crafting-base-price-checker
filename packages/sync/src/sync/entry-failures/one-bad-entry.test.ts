import { describe, expect, it } from 'vitest';

import { timeoutError } from '../../pricing/price-entry.test-support.ts';
import { DIRECTIONS } from '../../rare-jewels/test-support.ts';
import { listOf } from './lists.test-support.ts';
import { countOf, HOUR_MS, HTML, keyAt, runSession, status } from './test-support.ts';
import type { Answer } from './test-support.ts';

const LIMITS: Record<string, string> = {
  'x-rate-limit-policy': 'short-policy',
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '5:10:60',
  'x-rate-limit-ip-state': '1:10:0',
};

const BAD = 1;
const usual: Answer = undefined;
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

  it.each([
    ['refused', status(400)],
    ['unreadable', HTML],
  ])('its search is answered and its fetch is always %s: the others are priced in each pass', async (_label, answer) => {
    const list = listOf(name, 5, { isPriced: true });
    const bad = keyAt(list.keys, BAD);

    const run = await runSession(list, {
      answer: () => usual,
      fetchAnswer: (key) => (key === bad ? answer : undefined),
      isEnd: ({ passes }) => passes >= PASSES,
    });

    for (const key of list.keys) {
      expect(countOf(run.searched, key)).toBe(PASSES);
    }
    expect(run.pauses).toEqual([]);
    expect(run.lines.filter((line) => line.includes('(one entry failed)'))).toHaveLength(PASSES);
  });

  it('the first entry of each pass is refused: the report counts the requests of its own pass', async () => {
    const list = listOf(name, 4, { isPriced: true });
    const bad = keyAt(list.keys, 0);

    const run = await runSession(list, {
      answer: (key) => (key === bad ? status(400) : undefined),
      isEnd: ({ passes }) => passes >= PASSES,
    });

    // The first report after the end of a pass is the one of its last chunk.
    const [, first, second, third] = [0, 1, 2, 3].map((pass) => run.reports.find(({ passes }) => passes === pass));
    expect(second?.counted).toBe((second?.sent ?? 0) - (first?.sent ?? 0));
    expect(third?.counted).toBe((third?.sent ?? 0) - (second?.sent ?? 0));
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
  it('another error, which sets no attempt time: the others are priced, and it is tried again', async () => {
    const list = listOf('crafting-bases', 5, { isPriced: true, pinned: [0] });
    const pinned = keyAt(list.keys, 0);

    const run = await runSession(list, {
      answer: (key) => (key === pinned ? new Error('boom') : undefined),
      isEnd: ({ searches }) => searches.length >= 12,
    });

    for (const key of list.keys.slice(1)) {
      expect(run.searched).toContain(key);
    }
    expect(countOf(run.searched, pinned)).toBeGreaterThanOrEqual(2);
    // Never two in a row: each other entry gets its turn.
    expect(run.searched.some((key, index) => key === pinned && run.searched[index + 1] === pinned)).toBe(false);
  });

  it('two with another error, and a good one: each other entry is priced', async () => {
    const list = listOf('crafting-bases', 8, { isPriced: true, pinned: [0, 1, 2] });
    const bad = list.keys.slice(0, 2);

    const run = await runSession(list, {
      answer: (key) => (bad.includes(key) ? new Error('boom') : undefined),
      isEnd: ({ searches }) => searches.length >= 30,
    });

    for (const key of list.keys.slice(2)) {
      expect(run.searched).toContain(key);
    }
    for (const key of bad) {
      expect(countOf(run.searched, key)).toBeGreaterThanOrEqual(2);
    }
  });

  it('twelve that are refused: the others are priced before the safety stop', async () => {
    const pinned = Array.from({ length: 12 }, (_, index) => index);
    const list = listOf('crafting-bases', 16, { isPriced: true, pinned });
    const bad = new Set(list.keys.slice(0, 12));

    const run = await runSession(list, {
      answer: (key) => (bad.has(key) ? status(400) : undefined),
      isEnd: ({ searches }) => searches.length >= 18,
    });

    for (const key of list.keys.slice(12)) {
      expect(run.searched).toContain(key);
    }
    expect(run.pauses).toEqual([]);
  });

  it('a good one that failed once is tried again, also when the only other entry is always refused', async () => {
    const list = listOf('crafting-bases', 2, { isPriced: true, pinned: [0] });
    const pinned = keyAt(list.keys, 0);

    const run = await runSession(list, {
      argv: ['--pinned-max-age', '1'],
      answer: (key, { nth }) => {
        const first = nth === 1 ? status(503) : undefined;
        return key === pinned ? first : status(400);
      },
      isEnd: ({ searches }) => searches.length >= 14,
    });

    expect(run.searched[0]).toBe(pinned);
    expect(run.searches.filter(({ key, isFailed }) => key === pinned && !isFailed).length).toBeGreaterThanOrEqual(1);
  });

  it('another error in a list with no other kind of entry: the other pinned entries go first', async () => {
    const list = listOf('crafting-bases', 4, { isPriced: true, pinned: [0, 1, 2, 3] });
    const bad = keyAt(list.keys, 0);

    const run = await runSession(list, {
      answer: (key) => (key === bad ? new Error('boom') : undefined),
      isEnd: ({ searches }) => searches.length >= 6,
    });

    expect(run.searched.slice(0, 4)).toEqual(list.keys);
    expect(run.searched.slice(4)).toEqual([bad, bad]);
  });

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
