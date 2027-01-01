import { RareJewelTypeSchema, type RareJewelType } from '@poe/contracts';
import type { StashSearchTriple } from '@poe/core';

import type { BuildKind, BuildRequest, ResultByKind } from './build-request';

export type TriplesByType = Readonly<Record<RareJewelType, readonly StashSearchTriple[]>>;

/** What the page shows now: the prices of the page and the Payout Threshold. */
export interface Wanted {
  readonly triples: TriplesByType;
  readonly threshold: number;
}

/** A result, with the request that it answers. */
export interface Answer<Kind extends BuildKind = BuildKind> {
  readonly request: BuildRequest<Kind>;
  readonly result: ResultByKind[Kind];
}

export interface BuildQueue {
  readonly want: (wanted: Wanted) => void;
  readonly stop: () => void;
}

/** True when the answer holds for these prices at this threshold. */
export function isCurrent({ request }: Pick<Answer, 'request'>, { triples, threshold }: Wanted): boolean {
  return request.threshold === threshold && request.triples === triples[request.jewelType];
}

export interface BuildListeners<Kind extends BuildKind> {
  readonly onAnswer: (answer: Answer<Kind>) => void;
  readonly onFailure: () => void;
}

/** A worker with one request at a time, because a running build cannot stop. Throws when the worker cannot start. */
export function startBuilds<Kind extends BuildKind>(kind: Kind, { onAnswer, onFailure }: BuildListeners<Kind>): BuildQueue {
  const worker = new Worker(new URL('stash-search.worker.ts', import.meta.url), { type: 'module' });
  const answers = new Map<RareJewelType, Answer<Kind>>();
  // The type that waits longest stands first.
  let order: readonly RareJewelType[] = RareJewelTypeSchema.options;
  let wanted: Wanted | undefined;
  let running: BuildRequest<Kind> | undefined;

  const sendNext = (): void => {
    if (wanted === undefined || running !== undefined) {
      return;
    }
    const { triples, threshold } = wanted;
    const jewelType = order.find((type) => {
      const answer = answers.get(type);
      return answer === undefined || !isCurrent(answer, { triples, threshold });
    });
    if (jewelType === undefined) {
      return;
    }
    order = [...order.filter((type) => type !== jewelType), jewelType];
    running = { kind, jewelType, triples: triples[jewelType], threshold };
    worker.postMessage(running);
  };

  worker.addEventListener('message', ({ data }: MessageEvent<ResultByKind[Kind]>) => {
    if (running === undefined) {
      return;
    }
    const answer = { request: running, result: data };
    const { jewelType } = running;
    running = undefined;
    const held = answers.get(jewelType);
    // A threshold that went away and came back: the late answer must not replace the one that is right.
    if (held === undefined || wanted === undefined || !isCurrent(held, wanted)) {
      answers.set(jewelType, answer);
      onAnswer(answer);
    }
    sendNext();
  });
  worker.addEventListener('error', () => {
    worker.terminate();
    onFailure();
  });
  return {
    want: (next) => {
      wanted = next;
      sendNext();
    },
    stop: () => {
      worker.terminate();
    },
  };
}
