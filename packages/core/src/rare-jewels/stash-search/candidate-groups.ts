import type { SearchSpace } from './search-space.ts';
import type { SeededRandom } from './seeded-random.ts';

/** One group of a text: each triple that it was made for holds at least one of its pieces. */
export interface CandidateGroup {
  readonly pieces: readonly number[];
  /** For each modifier, whether a piece of the group matches it. */
  readonly matches: readonly boolean[];
  /** With the space, the quotes and the signs between the pieces. */
  readonly characters: number;
}

const SPACE_AND_QUOTES = 3;

export function groupOf({ pieces, slots }: Pick<SearchSpace, 'pieces' | 'slots'>, chosen: readonly number[]): CandidateGroup {
  const matches = slots.map(() => false);
  let characters = SPACE_AND_QUOTES + chosen.length - 1;
  for (const index of chosen) {
    const piece = pieces[index];
    characters += piece?.text.length ?? 0;
    const matched = piece?.modifiers ?? [];
    for (const modifier of matched) {
      matches[modifier] = true;
    }
  }
  return { pieces: chosen, matches, characters };
}

/** How one candidate weighs its pieces. Different weights give different groups. */
interface Taste {
  /** The cost of each modifier that the group does not match yet. */
  readonly modifierCosts: readonly number[];
  readonly lengthPower: number;
}

function tasteOf(modifierCount: number, random: SeededRandom): Taste {
  const spread = 3 * random();
  return {
    modifierCosts: Array.from({ length: modifierCount }, () => Math.exp(spread * (random() - 0.5))),
    lengthPower: 0.2 + random(),
  };
}

interface Draft {
  readonly chosen: number[];
  readonly matches: boolean[];
  /** For each piece, the triples that it hits and no chosen piece does. */
  readonly openHits: number[];
}

function bestPiece({ pieces }: SearchSpace, { matches, openHits }: Draft, { modifierCosts, lengthPower }: Taste): number | undefined {
  let best: number | undefined;
  let bestScore = 0;
  for (const [index, hits] of openHits.entries()) {
    const piece = pieces[index];
    if (hits === 0 || piece === undefined) {
      continue;
    }
    let cost = 0.5;
    for (const modifier of piece.modifiers) {
      cost += matches[modifier] === true ? 0 : (modifierCosts[modifier] ?? 0);
    }
    const score = hits / (cost * (piece.text.length + 1) ** lengthPower);
    if (score <= bestScore) {
      continue;
    }
    best = index;
    bestScore = score;
  }
  return best;
}

/** Drops each piece whose triples the other pieces hit too, the earliest choice first. */
function withoutSpare({ triplesOfPiece }: SearchSpace, chosen: readonly number[], wanted: readonly boolean[]): readonly number[] {
  const hits = wanted.map(() => 0);
  const addHits = (piece: number, step: number): void => {
    const triples = triplesOfPiece[piece] ?? [];
    for (const triple of triples) {
      hits[triple] = (hits[triple] ?? 0) + step;
    }
  };
  for (const piece of chosen) {
    addHits(piece, 1);
  }
  return chosen.filter((piece) => {
    const isSpare = triplesOfPiece[piece]?.every((triple) => wanted[triple] !== true || (hits[triple] ?? 0) > 1) === true;
    if (isSpare) {
      addHits(piece, -1);
    }
    return !isSpare;
  });
}

/** What every candidate for the same triples starts from. */
interface Start {
  readonly wanted: readonly boolean[];
  /** For each piece, the wanted triples that it hits. */
  readonly hits: readonly number[];
}

function candidateGroup(space: SearchSpace, { wanted, hits }: Start, random: SeededRandom): CandidateGroup {
  const taste = tasteOf(space.slots.length, random);
  const draft: Draft = { chosen: [], matches: space.slots.map(() => false), openHits: [...hits] };
  const open = [...wanted];
  for (let piece = bestPiece(space, draft, taste); piece !== undefined; piece = bestPiece(space, draft, taste)) {
    draft.chosen.push(piece);
    const modifiers = space.pieces[piece]?.modifiers ?? [];
    for (const modifier of modifiers) {
      draft.matches[modifier] = true;
    }
    const closed = (space.triplesOfPiece[piece] ?? []).filter((triple) => open[triple]);
    for (const triple of closed) {
      open[triple] = false;
      const pieces = space.piecesOfTriple[triple] ?? [];
      for (const other of pieces) {
        draft.openHits[other] = (draft.openHits[other] ?? 0) - 1;
      }
    }
  }
  return groupOf(space, withoutSpare(space, draft.chosen, wanted));
}

/** Groups with at least one piece of each triple. Each triple must have a piece. */
export function candidateGroups(space: SearchSpace, triples: readonly number[], random: SeededRandom, count: number): readonly CandidateGroup[] {
  const named = new Set(triples);
  const wanted = space.triples.map((_, triple) => named.has(triple));
  const hits = space.triplesOfPiece.map((ofPiece) => ofPiece.filter((triple) => wanted[triple]).length);
  return Array.from({ length: count }, () => candidateGroup(space, { wanted, hits }, random));
}
