import { compareByCodeUnit } from '@poe/contracts';

import type { JewelPool, JewelPoolModifier } from './jewel-pool.ts';
import { FIXED_JEWEL_LINES } from './jewel-text.ts';
import { pieceTest } from './stash-search/text-match.ts';

/** The pieces of a stash search (AD-53). */

export interface SearchPiece {
  readonly text: string;
  /** The indexes, in `pool.modifiers`, of the modifiers whose stat line the piece matches. */
  readonly modifiers: readonly number[];
}

const MIN_CHARACTERS = 4;
const MIN_CHARACTERS_OF_ONE_WORD = 5;
/** A longer part adds characters and almost never a new set of modifiers. */
const MAX_CHARACTERS = 18;
const STARTS_WITH_NUMBER = String.raw`^\d.+`;

/** The parts of one run of letters and spaces, with their start. */
function partsOf(run: string): { readonly part: string; readonly start: number }[] {
  const parts: { readonly part: string; readonly start: number }[] = [];
  for (let start = 0; start < run.length; start++) {
    for (let end = start + MIN_CHARACTERS; end <= Math.min(run.length, start + MAX_CHARACTERS); end++) {
      const part = run.slice(start, end);
      if (part.trim() === part && (part.length >= MIN_CHARACTERS_OF_ONE_WORD || part.includes(' '))) {
        parts.push({ part, start });
      }
    }
  }
  return parts;
}

/** Each piece that matches the line, with and without its two anchors. */
function piecesOfLine(line: string): ReadonlySet<string> {
  const pieces = new Set<string>();
  const isStartsWithNumber = /^\d/.test(line);
  const runs = line.matchAll(/[a-z ]+/g);
  for (const { 0: run, index } of runs) {
    for (const { part, start } of partsOf(run)) {
      const from = index + start;
      const forms = from + part.length === line.length ? [part, `${part}$`] : [part];
      // The pattern needs the digit and one more character in front.
      const anchored = isStartsWithNumber && from >= 2 ? forms.map((form) => `${STARTS_WITH_NUMBER}${form}`) : [];
      for (const form of [...forms, ...anchored]) {
        pieces.add(form);
      }
    }
  }
  return pieces;
}

/** For each piece, how many wordings of each modifier it matches. */
function wordingCounts(modifiers: readonly JewelPoolModifier[]): ReadonlyMap<string, ReadonlyMap<number, number>> {
  const counts = new Map<string, Map<number, number>>();
  for (const [index, { wordings }] of modifiers.entries()) {
    const pieces = wordings.flatMap((wording) => [...piecesOfLine(wording.toLowerCase())]);
    for (const piece of pieces) {
      const ofPiece = counts.get(piece) ?? new Map<number, number>();
      counts.set(piece, ofPiece);
      ofPiece.set(index, (ofPiece.get(index) ?? 0) + 1);
    }
  }
  return counts;
}

function isRefused(piece: string, matched: ReadonlyMap<number, number>, modifiers: readonly JewelPoolModifier[]): boolean {
  const isMatch = pieceTest(piece);
  return (
    FIXED_JEWEL_LINES.some((line) => isMatch(line)) ||
    modifiers.some(({ affixName }, index) => !matched.has(index) && isMatch(affixName))
  );
}

/** The shortest safe piece for each set of modifiers that one can tell apart. */
export function searchPieces({ modifiers }: Pick<JewelPool, 'modifiers'>): readonly SearchPiece[] {
  const bySet = new Map<string, SearchPiece>();
  for (const [text, matched] of wordingCounts(modifiers)) {
    if (matched.entries().some(([index, count]) => count !== modifiers[index]?.wordings.length)) {
      continue;
    }
    const indexes = matched.keys().toArray().toSorted((a, b) => a - b);
    const key = indexes.join(',');
    const best = bySet.get(key);
    const isBetter = best === undefined || text.length < best.text.length || (text.length === best.text.length && text < best.text);
    if (isBetter && !isRefused(text, matched, modifiers)) {
      bySet.set(key, { text, modifiers: indexes });
    }
  }
  return bySet.values().toArray().toSorted((a, b) => compareByCodeUnit(a.text, b.text));
}
