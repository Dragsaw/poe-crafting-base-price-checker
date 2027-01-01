import type { RareJewelType } from '@poe/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';

import { startBuilds, type Answer, type BuildQueue, type TriplesByType, type Wanted } from './build-queue';
import type { BuildKind } from './build-request';

export interface Builds<Kind extends BuildKind> {
  /** The worker or its pool file did not load, or a build failed. */
  readonly isUnavailable: boolean;
  /** The last answer of each type, also when it answers an older request. */
  readonly answers: Partial<Readonly<Record<RareJewelType, Answer<Kind>>>>;
  readonly wanted: Wanted;
}

/** The builds of one kind, in a worker that lives as long as the caller (AD-53, AD-54). */
export function useBuilds<Kind extends BuildKind>(kind: Kind, triples: TriplesByType, threshold: number): Builds<Kind> {
  const [answers, setAnswers] = useState<Builds<Kind>['answers']>({});
  const [isUnavailable, setUnavailable] = useState(false);
  const queue = useRef<BuildQueue>(undefined);
  const wanted = useMemo(() => ({ triples, threshold }), [triples, threshold]);

  useEffect(() => {
    const onFailure = (): void => {
      queue.current = undefined;
      setUnavailable(true);
    };
    try {
      queue.current = startBuilds(kind, {
        onAnswer: (answer) => {
          setAnswers((current) => ({ ...current, [answer.request.jewelType]: answer }));
        },
        onFailure,
      });
    } catch {
      onFailure();
    }
    return () => {
      queue.current?.stop();
      queue.current = undefined;
    };
  }, [kind]);
  // After the effect above, so that the first run finds the queue.
  useEffect(() => {
    queue.current?.want(wanted);
  }, [wanted]);
  return { isUnavailable, answers, wanted };
}
