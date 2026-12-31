import type { RareJewelArchetype, RareJewelTrackedFile } from '@poe/contracts';
import type { RareJewelCheck } from '@poe/core';

import { readText, required } from '../json-files/json-files.ts';
import type { Result } from '../json-files/result.ts';
import { ALL_CASES, CALIBRATION_CASES, caseProblems } from './calibration.ts';
import { type Candidate, formCandidates } from './candidates.ts';
import { type Checkpoint, loadCheckpoint } from './checkpoint.ts';
import { exceptionProblems, type Exceptions } from './decision.ts';
import { parseTrackedList, readExceptions, readPools, readStatTexts, readWeights } from './input-files.ts';
import { type Ask, createAsker, type QuestionTexts } from './questions.ts';

/** Everything that a run reads and checks before it needs a key, so a bad input costs nothing. */

export interface CuratePaths {
  readonly pools: string;
  readonly exceptions: string;
  readonly catalogue: string;
  readonly weights: string;
  /** The list on disk, which a finished run replaces. */
  readonly list: string;
  readonly checkpoint: string;
  /** Exists while a live run is active. */
  readonly lock: string;
}

/** Gives the text of the list at `HEAD`, or `undefined` when that commit has no list. */
export type CommittedReader = () => Result<string | undefined>;

export interface CurateInputs {
  readonly archetypes: readonly RareJewelArchetype[];
  readonly candidates: readonly Candidate[];
  readonly dropped: ReadonlyMap<RareJewelCheck, number>;
  readonly unvalidated: number;
  readonly exceptions: Exceptions;
  /** The list at `HEAD`. */
  readonly committed: RareJewelTrackedFile | undefined;
  /** The list on disk at the start: `text` shows a later edit, and `file` an uncommitted one. */
  readonly onDisk: { readonly text: string | undefined; readonly file: RareJewelTrackedFile | undefined };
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

type Files = Pick<CurateInputs, 'archetypes' | 'exceptions' | 'committed' | 'onDisk' | 'checkpoint' | 'candidates' | 'dropped' | 'unvalidated'> & {
  readonly texts: ReadonlyMap<string, string>;
  readonly misplaced: readonly string[];
};

function readLists(path: string, readCommitted: CommittedReader): Result<Pick<Files, 'committed' | 'onDisk'>> {
  const text = readText(path);
  if (!text.ok) {
    return text;
  }
  const file = parseTrackedList(path, text.value);
  if (!file.ok) {
    return file;
  }
  const committedText = readCommitted();
  if (!committedText.ok) {
    return committedText;
  }
  const committed = parseTrackedList('the committed list', committedText.value);
  return committed.ok ? { ok: true, value: { committed: committed.value, onDisk: { text: text.value, file: file.value } } } : committed;
}

function readFiles(paths: CuratePaths, readCommitted: CommittedReader): Result<Files> {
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
  const lists = readLists(paths.list, readCommitted);
  if (!lists.ok) {
    return lists;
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
      ...lists.value,
      checkpoint: checkpoint.value,
      ...formCandidates(pools.value, weights.value),
    },
  };
}

export function prepare(paths: CuratePaths, questions: QuestionTexts, readCommitted: CommittedReader): Result<CurateInputs> {
  const files = readFiles(paths, readCommitted);
  if (!files.ok) {
    return files;
  }
  const { texts, misplaced, ...inputs } = files.value;
  const { archetypes, candidates, exceptions } = inputs;
  const problems = [
    ...caseProblems(ALL_CASES),
    ...textProblems(archetypes, texts, paths.catalogue),
    ...exceptionProblems(exceptions, new Set(candidates.map(({ key }) => key))),
    ...misplaced,
    ...(candidates.length === 0 ? [`the archetypes of ${paths.pools} form no legal triple`] : []),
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
