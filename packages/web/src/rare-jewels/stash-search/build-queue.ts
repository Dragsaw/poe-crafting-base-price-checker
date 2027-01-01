import { RareJewelTypeSchema, type RareJewelType } from '@poe/contracts';
import type { StashSearches, StashSearchTriple } from '@poe/core';

import type { StashSearchRequest } from './build-request';

export type TriplesByType = Readonly<Record<RareJewelType, readonly StashSearchTriple[]>>;

/** What the strip shows now: the prices of the page and the Payout Threshold. */
export interface Wanted {
  readonly triples: TriplesByType;
  readonly threshold: number;
}

/** The searches, with the request that they answer. */
export interface Answer {
  readonly request: StashSearchRequest;
  readonly searches: StashSearches;
}

export interface BuildQueue {
  readonly want: (wanted: Wanted) => void;
  readonly stop: () => void;
}

/** True when the answer holds for these prices at this threshold. */
export function isCurrent({ request }: Answer, { triples, threshold }: Wanted): boolean {
  return request.threshold === threshold && request.triples === triples[request.jewelType];
}

/** A worker with one request at a time, because a running build cannot stop. Throws when the worker cannot start. */
export function startBuilds({ onAnswer, onFailure }: { readonly onAnswer: (answer: Answer) => void; readonly onFailure: () => void }): BuildQueue {
  const worker = new Worker(new URL('stash-search.worker.ts', import.meta.url), { type: 'module' });
  const answers = new Map<RareJewelType, Answer>();
  // The type that waits longest stands first.
  let order: readonly RareJewelType[] = RareJewelTypeSchema.options;
  let wanted: Wanted | undefined;
  let running: StashSearchRequest | undefined;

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
    running = { jewelType, triples: triples[jewelType], threshold };
    worker.postMessage(running);
  };

  worker.addEventListener('message', ({ data }: MessageEvent<StashSearches>) => {
    if (running === undefined) {
      return;
    }
    const answer = { request: running, searches: data };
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
