import type { RareJewelArchetype, RareJewelTrackedEntry } from '@poe/contracts';
import type { RareJewelCheck } from '@poe/core';

import { CALIBRATION_CASES } from './calibration.ts';
import { type Candidate, formCandidates } from './candidates.ts';
import { type Checkpoint, loadCheckpoint } from './checkpoint.ts';
import { exceptionProblems, type Exceptions } from './decision.ts';
import { readExceptions, readPools, readStatTexts, readTrackedList, readWeights, required } from './input-files.ts';
import { type Ask, createAsker, type QuestionTexts } from './questions.ts';
import type { Result } from './result.ts';

/** Everything that a run reads and checks before it needs a key, so a bad input costs nothing. */

export interface CuratePaths {
  readonly pools: string;
  readonly exceptions: string;
  readonly catalogue: string;
  readonly weights: string;
  /** The committed list: read for the difference, then replaced. */
  readonly list: string;
  readonly checkpoint: string;
}

export interface CurateInputs {
  readonly archetypes: readonly RareJewelArchetype[];
  readonly candidates: readonly Candidate[];
  readonly dropped: ReadonlyMap<RareJewelCheck, number>;
  readonly unvalidated: number;
  readonly exceptions: Exceptions;
  readonly committed: readonly RareJewelTrackedEntry[];
  readonly checkpoint: Checkpoint;
  readonly calibration: readonly Ask[];
  /** The candidates that are no calibration case. */
  readonly others: readonly Ask[];
}

function textProblems(archetypes: readonly RareJewelArchetype[], texts: ReadonlyMap<string, string>, path: string): string[] {
  const users = [
    ...archetypes.map(({ id, prefixStatIds, suffixStatIds }) => ({ user: `archetype ${id}`, statIds: [...prefixStatIds, ...suffixStatIds] })),
    ...CALIBRATION_CASES.map(({ id, triple }) => ({ user: `calibration case ${id}`, statIds: triple.statIds })),
  ];
  return users.flatMap(({ user, statIds }) =>
    statIds.filter((statId) => !texts.has(statId)).map((statId) => `${user}: ${path} holds no text for ${statId}`),
  );
}

type Files = Pick<CurateInputs, 'archetypes' | 'exceptions' | 'committed' | 'checkpoint' | 'candidates' | 'dropped' | 'unvalidated'> & {
  readonly texts: ReadonlyMap<string, string>;
};

function readFiles(paths: CuratePaths): Result<Files> {
  const pools = readPools(paths.pools);
  if (!pools.ok) {
    return pools;
  }
  const exceptions = readExceptions(paths.exceptions);
  if (!exceptions.ok) {
    return exceptions;
  }
  const texts = readStatTexts(paths.catalogue);
  if (!texts.ok) {
    return texts;
  }
  const weights = required(paths.weights, readWeights(paths.weights));
  if (!weights.ok) {
    return weights;
  }
  const committed = readTrackedList(paths.list);
  if (!committed.ok) {
    return committed;
  }
  const checkpoint = loadCheckpoint(paths.checkpoint);
  if (!checkpoint.ok) {
    return checkpoint;
  }
  return {
    ok: true,
    value: {
      archetypes: pools.value,
      exceptions: exceptions.value,
      texts: texts.value,
      committed: committed.value?.entries ?? [],
      checkpoint: checkpoint.value,
      ...formCandidates(pools.value, weights.value),
    },
  };
}

export function prepare(paths: CuratePaths, questions: QuestionTexts): Result<CurateInputs> {
  const files = readFiles(paths);
  if (!files.ok) {
    return files;
  }
  const { texts, ...inputs } = files.value;
  const { archetypes, candidates, exceptions } = inputs;
  const problems = [
    ...textProblems(archetypes, texts, paths.catalogue),
    ...exceptionProblems(exceptions, new Set(candidates.map(({ key }) => key))),
  ];
  if (problems.length > 0) {
    return { ok: false, error: problems.join('\n') };
  }
  const askOf = createAsker({ archetypes, texts: questions, textOf: (statId) => texts.get(statId) ?? '' });
  const calibrationKeys = new Set(CALIBRATION_CASES.map(({ triple }) => triple.key));
  return {
    ok: true,
    value: {
      ...inputs,
      calibration: CALIBRATION_CASES.map(({ triple }) => askOf(triple)),
      others: candidates.filter(({ key }) => !calibrationKeys.has(key)).map((candidate) => askOf(candidate)),
    },
  };
}
