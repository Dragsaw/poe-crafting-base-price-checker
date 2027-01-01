import type { Slot } from '../../probability.ts';
import type { JewelPool } from '../jewel-pool.ts';
import type { SearchPiece } from '../search-pieces.ts';

/** What the search for a text reads, with indexes in place of ids. */
export interface SearchSpace {
  readonly slots: readonly Slot[];
  readonly pieces: readonly SearchPiece[];
  /** The modifier indexes of each triple that a text has to find. */
  readonly triples: readonly (readonly number[])[];
  /** The pieces that match at least one modifier of each triple. */
  readonly piecesOfTriple: readonly (readonly number[])[];
  /** The same relation from the side of the piece. */
  readonly triplesOfPiece: readonly (readonly number[])[];
}

/** Pieces that hit no triple add nothing. Of two that hit the same triples, the one with fewer modifiers is enough. */
function usefulPieces(pieces: readonly SearchPiece[], triples: SearchSpace['triples']): SearchPiece[] {
  const wanted = new Set(triples.flat());
  const best = new Map<string, SearchPiece[]>();
  const bySize = pieces.toSorted((a, b) => a.modifiers.length - b.modifiers.length || a.text.length - b.text.length);
  for (const piece of bySize) {
    const key = piece.modifiers.filter((modifier) => wanted.has(modifier)).join(',');
    const same = best.get(key) ?? [];
    const isDominated = same.some((other) => other.text.length <= piece.text.length && other.modifiers.every((m) => piece.modifiers.includes(m)));
    if (key !== '' && !isDominated) {
      best.set(key, [...same, piece]);
    }
  }
  return best.values().toArray().flat();
}

export function searchSpace(pool: JewelPool, allPieces: readonly SearchPiece[], triples: SearchSpace['triples']): SearchSpace {
  const pieces = usefulPieces(allPieces, triples);
  const piecesOfModifier = pool.modifiers.map((_, modifier) =>
    pieces
      .keys()
      .filter((piece) => pieces[piece]?.modifiers.includes(modifier))
      .toArray(),
  );
  const piecesOfTriple = triples.map((triple) => [...new Set(triple.flatMap((modifier) => piecesOfModifier[modifier] ?? []))]);
  const triplesOfPiece = pieces.map((): number[] => []);
  for (const [triple, ofTriple] of piecesOfTriple.entries()) {
    for (const piece of ofTriple) {
      triplesOfPiece[piece]?.push(triple);
    }
  }
  return { slots: pool.modifiers.map(({ slot }) => slot), pieces, triples, piecesOfTriple, triplesOfPiece };
}
