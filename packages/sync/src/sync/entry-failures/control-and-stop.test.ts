import { describe, expect, it } from 'vitest';

import { trackedText } from '../../chunk/run-chunk/test-support.ts';
import { SYNC_PROFILE_PATHS } from '../../rare-jewels/profile-selection.ts';
import { DIRECTIONS } from '../../rare-jewels/test-support.ts';
import { SESSION_COOKIE_ENV_VAR } from '../../trade/session-auth.ts';
import { listOf } from './lists.test-support.ts';
import { COLD_MS, countOf, HOUR_MS, HTML, keyAt, runSession, SIX_HOURS_MS, status } from './test-support.ts';
import type { Sent } from './test-support.ts';

const LIMITS: Record<string, string> = {
  'x-rate-limit-policy': 'short-policy',
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '5:10:60',
  'x-rate-limit-ip-state': '1:10:0',
};

const CONTROL_LINE = 'sync: 2 entries failed in a row; checking the trade site with';
const STOP_LINE = 'sync: safety stop:';

const failed = (searches: readonly Sent[]): Sent[] => searches.filter(({ isFailed }) => isFailed);
const pausesIn = (gaps: readonly number[]): number[] => gaps.filter((seconds) => seconds > 2 * HOUR_MS / 1000);

describe.each(DIRECTIONS)('%s: several failures in a row (AD-9)', (name) => {
  it('3 bad neighbours: the control answers, they stay done, and the pass ends', async () => {
    const list = listOf(name, 10, { isPriced: true });
    const bad = list.keys.slice(0, 3);

    const run = await runSession(list, {
      answer: (key) => (bad.includes(key) ? status(400) : undefined),
      isEnd: ({ passes }) => passes >= 2,
    });

    // The newest price that its last attempt gave is the control.
    expect(run.searched.slice(0, 4)).toEqual([...bad.slice(0, 2), keyAt(list.keys, -1), bad[2]]);
    for (const key of bad) {
      expect(countOf(run.searched, key)).toBe(2);
    }
    for (const key of list.keys.slice(3)) {
      expect(countOf(run.searched, key)).toBeGreaterThanOrEqual(2);
    }
    const lastOfPass = run.saves.findLast(({ completed }) => completed.length === list.keys.length);
    expect(lastOfPass?.completed).toEqual(expect.arrayContaining(bad));
    expect(run.pauses).toEqual([]);
    expect(run.logs).toContainEqual(`${CONTROL_LINE} ${keyAt(list.keys, -1)}`);
  });

  it('12 bad neighbours: one stop, after the tenth refusal, and the pass ends', async () => {
    const list = listOf(name, 20, { isPriced: true });
    const bad = list.keys.slice(0, 12);

    const run = await runSession(list, {
      answer: (key) => (bad.includes(key) ? status(400) : undefined),
      isEnd: ({ passes }) => passes >= 1,
    });

    const refused = failed(run.searches);
    expect(refused.map(({ key }) => key)).toEqual(bad);
    expect(run.pauses).toHaveLength(1);
    expect(run.pauses[0]).toBe((refused[9]?.at ?? 0) + 1000 + SIX_HOURS_MS);
    expect(refused[10]?.at).toBeGreaterThanOrEqual(run.pauses[0] ?? 0);
    expect(run.saves.find(({ notBefore }) => notBefore !== undefined)?.completed).toEqual(expect.arrayContaining(bad.slice(0, 9)));
    for (const key of list.keys.slice(12)) {
      expect(countOf(run.searched, key)).toBeGreaterThanOrEqual(1);
    }
    expect(run.logs.filter((line) => line.startsWith(STOP_LINE))).toHaveLength(1);
  });

  it.each([
    ['a 405', status(405)],
    ['a page', HTML],
  ])('the site answers each search with %s: 3 searches, 6 h, and nothing is used up', async (_label, refusal) => {
    const list = listOf(name, 12, { isPriced: true });
    const from = 3;
    let healedAt = Infinity;

    const run = await runSession(list, {
      answer: (_key, { nth, at }) => {
        healedAt = Math.min(healedAt, nth === from ? at + 13 * HOUR_MS : healedAt);
        return nth >= from && at < healedAt ? refusal : undefined;
      },
      isEnd: ({ passes }) => passes >= 1,
    });

    const refused = failed(run.searches);
    // Three stops in 13 h: at the start, after 6 h and after 12 h.
    expect(refused).toHaveLength(9);
    expect(run.pauses).toHaveLength(3);
    for (const [index, until] of run.pauses.entries()) {
      const last = refused[index * 3 + 2];
      expect(until).toBe((last?.at ?? 0) + 1000 + SIX_HOURS_MS);
      expect(run.searches.filter(({ at }) => at > (last?.at ?? 0) && at < until)).toEqual([]);
      const open = refused.slice(index * 3, index * 3 + 3).map(({ key }) => key);
      expect(new Set(open).size).toBe(3);
      const saved = run.saves.filter(({ notBefore }) => notBefore !== undefined && Date.parse(notBefore) === until);
      expect(saved.length).toBeGreaterThan(0);
      for (const { completed } of saved) {
        expect(completed.filter((key) => open.includes(key))).toEqual([]);
      }
    }
    const priced = run.searches.filter(({ isFailed }) => !isFailed);
    expect(new Set(priced.map(({ key }) => key))).toEqual(new Set(list.keys));
    expect(run.logs.filter((line) => line.startsWith(STOP_LINE))).toHaveLength(3);
  });

  it.each([
    ['no headers', {}],
    ['rate-limit headers', LIMITS],
  ])('an outage of 12 h, %s: growing waits, only controls, and no entry is lost', async (_label, headers) => {
    const list = listOf(name, 16, { isPriced: true });
    let endsAt = Infinity;

    const run = await runSession(list, {
      answer: (_key, { at }) => {
        endsAt = Math.min(endsAt, at + 12 * HOUR_MS);
        return at < endsAt ? status(503, headers) : undefined;
      },
      isEnd: ({ passes }) => passes >= 1,
    });

    const failures = failed(run.searches);
    const waits = run.gaps.slice(0, failures.length).map((seconds) => seconds - 1);
    const expected = failures.map((_, index) => Math.min((COLD_MS / 1000) * 2 ** index, SIX_HOURS_MS / 1000));
    expect(waits).toEqual(expected);
    // The two oldest entries, then the newest prices.
    const controls = list.keys.slice(2).toReversed();
    expect(failures.map(({ key }) => key)).toEqual([...list.keys.slice(0, 2), ...controls].slice(0, failures.length));
    expect(run.searches[failures.length]?.key).toBe(controls[failures.length - 2]);
    const priced = run.searches.filter(({ isFailed }) => !isFailed);
    expect(new Set(priced.map(({ key }) => key))).toEqual(new Set(list.keys));
    expect(run.pauses).toEqual([]);
  });

  it('each search is refused and no entry has a price: a stop after the third, and they stay done', async () => {
    const list = listOf(name, 7, { isPriced: false });

    const run = await runSession(list, { answer: () => status(400), isEnd: ({ searches }) => searches.length >= 6 });

    expect(run.searched).toEqual(list.keys.slice(0, 6));
    expect(pausesIn(run.gaps)).toEqual([SIX_HOURS_MS / 1000 + 1]);
    expect(run.gaps[2]).toBe(SIX_HOURS_MS / 1000 + 1);
    expect(new Set(run.completed)).toEqual(new Set(list.keys.slice(0, 6)));
  });

  it('each search gets a 503 and no entry has a price: growing waits, and then each entry is priced', async () => {
    const list = listOf(name, 4, { isPriced: false });
    const failures = 10;

    const run = await runSession(list, {
      answer: (_key, { nth }) => (nth <= failures ? status(503) : undefined),
      isEnd: ({ searches }) => new Set(searches.filter(({ isFailed }) => !isFailed).map(({ key }) => key)).size === list.keys.length,
    });

    expect(run.gaps.slice(0, failures)).toEqual(
      Array.from({ length: failures }, (_, index) => Math.min((COLD_MS / 1000) * 2 ** index, SIX_HOURS_MS / 1000) + 1),
    );
    expect(run.searched.slice(0, 4)).toEqual(list.keys);
    expect(run.pauses).toEqual([]);
  });

  it('an input file is edited during a safety stop: no request before its end', async () => {
    const list = listOf(name, 8, { isPriced: true });
    const { tracked } = SYNC_PROFILE_PATHS[name];
    const contents = (list.files[tracked] ?? { contents: trackedText(list.tracked) }).contents;
    let edits = 0;

    const run = await runSession(list, {
      answer: (_key, { nth }) => (nth <= 3 ? status(405) : undefined),
      onWait: ({ fs, now, saves }) => {
        if (saves.at(-1)?.notBefore === undefined) {
          return;
        }
        edits += 1;
        fs.setFile(tracked, { contents, modifiedAt: now });
      },
      isEnd: ({ searches }) => searches.length >= 5,
    });

    expect(edits).toBeGreaterThan(0);
    expect(run.pauses).toHaveLength(1);
    expect(run.searches[3]?.at).toBeGreaterThanOrEqual(run.pauses[0] ?? Infinity);
  });

  it('a 429 and a lost login between two refusals: not counted, never done, and no reset', async () => {
    const list = listOf(name, 9, { isPriced: true });
    const [first, second, third, fourth] = list.keys;
    const answers = [status(400), status(429, { 'retry-after': '60' }), status(403), status(400)];

    const run = await runSession(list, {
      env: { [SESSION_COOKIE_ENV_VAR]: 'test-cookie' },
      answer: (_key, { nth }) => answers[nth - 1],
      isEnd: ({ searches }) => searches.length >= 5,
    });

    expect(run.searched).toEqual([first, second, third, fourth, keyAt(list.keys, -1)]);
    expect(new Set(run.completed)).toEqual(new Set([first, fourth, keyAt(list.keys, -1)]));
  });

  it('two refusals and one good answer in turn: at most ten refused requests before a stop', async () => {
    const list = listOf(name, 3, { isPriced: true });
    const bad = new Set(list.keys.slice(0, 2));

    const run = await runSession(list, {
      answer: (key) => (bad.has(key) ? status(400) : undefined),
      isEnd: ({ now }) => now > Date.parse('2026-09-26T18:30:00.000Z'),
    });

    const until = run.pauses[0] ?? 0;
    expect(failed(run.searches).filter(({ at }) => at < until)).toHaveLength(10);
  });
});
