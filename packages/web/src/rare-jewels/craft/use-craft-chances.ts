import { RareJewelTypeSchema } from '@poe/contracts';
import type { CraftChances } from '@poe/core';
import { useMemo, useState } from 'react';

import type { TriplesByType } from '../stash-search/build-queue';
import { useBuilds, type Builds } from '../stash-search/use-builds';

export interface CraftChancesState {
  /** The worker or its pool file did not load, or a calculation failed. */
  readonly isUnavailable: boolean;
  /** The last chances of all three types at one threshold, which each item names. */
  readonly chances: readonly CraftChances[] | undefined;
}

function completeSet(answers: Builds<'chances'>['answers']): readonly CraftChances[] | undefined {
  const results = RareJewelTypeSchema.options.flatMap((jewelType) => answers[jewelType]?.result ?? []);
  const isComplete = results.length === RareJewelTypeSchema.options.length && results.every(({ threshold }) => threshold === results[0]?.threshold);
  return isComplete ? results : undefined;
}

/** The chances of the three types, calculated in a worker that lives as long as the tab (AD-54). */
export function useCraftChances(triples: TriplesByType, threshold: number): CraftChancesState {
  const { isUnavailable, answers } = useBuilds('chances', triples, threshold);
  const latest = useMemo(() => completeSet(answers), [answers]);
  const [chances, setChances] = useState(latest);
  // Answers for two thresholds side by side must not replace the last list (React adjust-state-during-render pattern).
  if (latest !== undefined && latest !== chances) {
    setChances(latest);
  }
  return { isUnavailable, chances };
}
