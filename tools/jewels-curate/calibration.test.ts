import { compareByCodeUnit } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { ALL_CASES, CALIBRATION_CASES, caseProblems, judgeCalibration, MIN_GATING, retired } from './calibration.ts';
import { tripleOf } from './candidates.ts';
import { goodScores, readSeed, readSeedReport } from './fixture.ts';

const EXPECTED_WORDS = { keep: 'active', prune: 'pruned', edge: 'edge' } as const;

/** The rows of the report's §4.2 table: case, expected word and modifier texts. */
function reportRows() {
  return readSeedReport()
    .split('\n')
    .filter((line) => /^\| `[RES]_/.test(line))
    .map((line) => {
      const cells = line.split('|').map((cell) => cell.trim());
      const word = cells[2] as keyof typeof EXPECTED_WORDS;
      return { id: cells[1]?.replaceAll('`', ''), expected: EXPECTED_WORDS[word], texts: cells[6]?.split(' + ').toSorted(compareByCodeUnit) };
    });
}

const countOf = (expected: string): number => CALIBRATION_CASES.filter((one) => one.expected === expected).length;

describe('ALL_CASES', () => {
  it('still holds each case of the seed report, in use or retired, and each case has its jewel type in its id', () => {
    const seed = new Map(readSeed().map((entry) => [tripleOf(entry.className, entry.statIds).key, entry]));
    const cases = ALL_CASES.map(({ id, expected, triple }) => ({
      id,
      expected,
      texts: seed.get(triple.key)?.modTexts.map(({ text }) => text).toSorted(compareByCodeUnit),
    }));
    const rows = reportRows();
    expect(rows).toHaveLength(25);
    expect(cases).toEqual(expect.arrayContaining(rows));
    expect(ALL_CASES.every(({ id, triple }) => triple.jewelType.startsWith(id.charAt(0)))).toBe(true);
  });

  it('is strong enough to gate', () => {
    expect(caseProblems(ALL_CASES)).toEqual([]);
  });
});

const retireAll = (expected: string) => ALL_CASES.map((one) => (one.expected === expected ? retired(one, 'the build is gone') : one));

describe('caseProblems', () => {
  it.each(['active', 'pruned'] as const)('refuses fewer %s cases than the minimum', (expected) => {
    expect(MIN_GATING[expected]).toBeLessThanOrEqual(countOf(expected));
    expect(caseProblems(retireAll(expected)).join('\n')).toContain(`only 0 calibration cases expect ${expected}`);
  });

  it('refuses a jewel type without an active case, and a retired case without a reason', () => {
    const noEmerald = ALL_CASES.filter(({ expected, triple }) => triple.jewelType !== 'Emerald' || expected !== 'active');
    expect(caseProblems(noEmerald)).toContain('no calibration case expects an active Emerald triple');
    const [first, ...rest] = ALL_CASES;
    expect(first && caseProblems([retired(first, ' '), ...rest])).toContain(`calibration case ${first?.id ?? ''} is retired without a reason`);
  });
});

const always = (value: number) => () => ({ no_clash: value, single_build_synergy: value });

describe('judgeCalibration', () => {
  it('passes the expected decisions and lists the edge cases', () => {
    const { edges, wrong } = judgeCalibration(({ key }) => goodScores(key));
    expect(wrong).toEqual([]);
    expect(edges).toHaveLength(countOf('edge'));
  });

  it('names a gating case with the wrong decision, in both directions', () => {
    const first = CALIBRATION_CASES.find(({ expected }) => expected === 'active');
    expect(judgeCalibration(always(1)).wrong).toHaveLength(countOf('pruned'));
    const { wrong } = judgeCalibration(always(0));
    expect(wrong).toHaveLength(countOf('active'));
    expect(wrong[0]).toContain(first?.id);
    expect(wrong[0]).toContain('expected active');
  });
});
