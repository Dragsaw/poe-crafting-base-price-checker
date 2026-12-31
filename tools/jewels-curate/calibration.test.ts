import { compareByCodeUnit } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { CALIBRATION_CASES, judgeCalibration } from './calibration.ts';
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

describe('CALIBRATION_CASES', () => {
  it('holds the 25 cases of the seed report, each one an entry of the seed', () => {
    const seed = new Map(readSeed().map((entry) => [tripleOf(entry.className, entry.statIds).key, entry]));
    const cases = CALIBRATION_CASES.map(({ id, expected, triple }) => ({
      id,
      expected,
      texts: seed.get(triple.key)?.modTexts.map(({ text }) => text).toSorted(compareByCodeUnit),
    }));
    expect(cases).toEqual(reportRows());
    expect(CALIBRATION_CASES.every(({ id, triple }) => triple.jewelType.startsWith(id.charAt(0)))).toBe(true);
  });

  it('has 14 active, 7 pruned and 4 edge cases', () => {
    const groups = Map.groupBy(CALIBRATION_CASES, ({ expected }) => expected);
    expect(new Map(groups.entries().map(([expected, cases]) => [expected, cases.length]))).toEqual(new Map([['active', 14], ['pruned', 7], ['edge', 4]]));
  });
});

const always = (value: number) => () => ({ no_clash: value, single_build_synergy: value });

describe('judgeCalibration', () => {
  it('passes the expected decisions and lists the four edge cases', () => {
    const { edges, wrong } = judgeCalibration(({ key }) => goodScores(key));
    expect(wrong).toEqual([]);
    expect(edges).toHaveLength(4);
  });

  it('names a gating case with the wrong decision, in both directions', () => {
    const [first] = CALIBRATION_CASES;
    expect(judgeCalibration(always(1)).wrong).toHaveLength(7);
    const { wrong } = judgeCalibration(always(0));
    expect(wrong).toHaveLength(14);
    expect(wrong[0]).toContain(first?.id);
    expect(wrong[0]).toContain('expected active');
  });
});
