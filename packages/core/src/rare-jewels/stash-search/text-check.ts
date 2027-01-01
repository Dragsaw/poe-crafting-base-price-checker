import type { JewelPool, JewelPoolModifier } from '../jewel-pool.ts';
import { jewelText, modifierLines } from '../jewel-text.ts';
import type { RebuiltModifier } from '../jewel-text.ts';
import type { LegalKinds } from './legal-kinds.ts';
import { groupTests, isMarkedBy } from './text-match.ts';
import type { LineTest } from './text-match.ts';

/** The second check of AD-53: it reads the finished text alone, and nothing of how the builder made it. */

export interface KindCounts {
  /** The kinds that the text marks in some wording. */
  readonly markedKinds: number;
  /** Those of them that hold a triple at or above the limit. */
  readonly worthKinds: number;
}

/** One rebuilt modifier for each of its wordings. */
const rebuiltOf = ({ slot, affixName, wordings }: JewelPoolModifier): RebuiltModifier[] => wordings.map((line) => ({ slot, affixName, line }));

/** The item texts for every choice of one wording for each modifier. */
function textsOf({ jewelType, modifiers }: JewelPool, indexes: readonly number[]): string[] {
  let choices: RebuiltModifier[][] = [[]];
  const held = indexes.flatMap((index) => modifiers[index] ?? []);
  for (const modifier of held) {
    choices = choices.flatMap((choice) => rebuiltOf(modifier).map((rebuilt) => [...choice, rebuilt]));
  }
  return choices.map((choice) => jewelText(jewelType, choice));
}

/** Whether the text marks a jewel with these modifiers in each of its wordings. */
export function isFoundInEachWording(text: string, pool: JewelPool, indexes: readonly number[]): boolean {
  const tests = groupTests(text);
  return textsOf(pool, indexes).every((itemText) => isMarkedBy(tests, itemText));
}

/** Two of them make the text of a rare jewel that holds nothing but its fixed lines. */
const BLANK_PREFIX: RebuiltModifier = { slot: 'prefix', affixName: '', line: '' };

/**
 * Counts over every legal kind. Each line stands alone (GM-82), so the lines of a modifier give the same answer on
 * each jewel, and one answer for each modifier and for the fixed lines serves all kinds.
 */
export function countKinds(text: string, pool: JewelPool, kinds: LegalKinds, worth: readonly (readonly number[])[]): KindCounts {
  const tests = groupTests(text);
  const full = (1 << tests.length) - 1;
  const fixed = maskOfLines(tests, jewelText(pool.jewelType, [BLANK_PREFIX, BLANK_PREFIX]).split('\n'));
  const masks = pool.modifiers.map((modifier) => maskOfLines(tests, rebuiltOf(modifier).flatMap((rebuilt) => modifierLines(rebuilt))) | fixed);
  let markedKinds = 0;
  kinds.forEach((p1, p2, s1, s2) => {
    const found = (masks[p1] ?? 0) | (masks[p2] ?? 0) | (masks[s1] ?? 0) | (masks[s2] ?? 0);
    markedKinds += found === full ? 1 : 0;
  });
  const isMarked = (kind: readonly number[]): boolean => {
    let found = fixed;
    for (const index of kind) {
      found |= masks[index] ?? 0;
    }
    return found === full;
  };
  return { markedKinds, worthKinds: worth.filter((kind) => isMarked(kind)).length };
}

function maskOfLines(tests: readonly LineTest[], lines: readonly string[]): number {
  let mask = 0;
  for (const [bit, isMatch] of tests.entries()) {
    mask |= lines.some((line) => isMatch(line)) ? 1 << bit : 0;
  }
  return mask;
}
