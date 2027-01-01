import type { RareJewelType } from '@poe/contracts';
import type { StashSearch } from '@poe/core';
import { useMemo } from 'react';

import { isCurrent, type Answer, type TriplesByType, type Wanted } from './build-queue';
import { useBuilds } from './use-builds';

/** `last` is the answer for the threshold before, which only keeps its place on the page. */
export type SearchState = StashSearch | { readonly state: 'preparing'; readonly last?: StashSearch };

interface TypeSearches {
  readonly jackpot: SearchState;
  readonly good: SearchState;
  readonly unpricedCount: number;
}

export interface StashSearchBoard {
  /** The worker or its pool file did not load, or a build failed. */
  readonly isUnavailable: boolean;
  readonly byType: Readonly<Record<RareJewelType, TypeSearches>>;
}

const PREPARING = { state: 'preparing' } as const;

function searchesOf(answer: Answer<'searches'> | undefined, jewelType: RareJewelType, wanted: Wanted): TypeSearches {
  if (answer === undefined || answer.request.triples !== wanted.triples[jewelType]) {
    return { jackpot: PREPARING, good: PREPARING, unpricedCount: 0 };
  }
  const { jackpot, good, unpricedCount } = answer.result;
  // The Jackpot limit is fixed, so an answer for another threshold still gives its text.
  return { jackpot, good: isCurrent(answer, wanted) ? good : { ...PREPARING, last: good }, unpricedCount };
}

/** The six searches, built in a worker that lives as long as the strip (AD-53). */
export function useStashSearches(triples: TriplesByType, threshold: number): StashSearchBoard {
  const { isUnavailable, answers, wanted } = useBuilds('searches', triples, threshold);
  const byType = useMemo(
    () => ({
      Ruby: searchesOf(answers.Ruby, 'Ruby', wanted),
      Emerald: searchesOf(answers.Emerald, 'Emerald', wanted),
      Sapphire: searchesOf(answers.Sapphire, 'Sapphire', wanted),
    }),
    [answers, wanted],
  );
  return { isUnavailable, byType };
}
