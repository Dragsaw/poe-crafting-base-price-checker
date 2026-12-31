import type { Triple } from './candidates.ts';
import type { Checkpoint } from './checkpoint.ts';
import type { Scores } from './decision.ts';
import type { Ask } from './questions.ts';
import type { Result } from './result.ts';
import type { Service } from './service-client.ts';

/** Batches of triples, asked one after another, each saved before the next (AD-52, *Request* and *Limits*). */

export const BATCH_SIZE = 100;

export type Batch = readonly [Ask, ...Ask[]];

/** Up to 100 triples of one jewel type per batch, because a request has one state. */
export function batchesOf(asks: readonly Ask[]): Batch[] {
  const groups = Map.groupBy(asks, ({ triple }) => triple.jewelType).values();
  return groups
    .flatMap((group) => Array.from({ length: Math.ceil(group.length / BATCH_SIZE) }, (_unused, index) => group.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE)))
    .flatMap(([first, ...rest]): Batch[] => (first === undefined ? [] : [[first, ...rest]]))
    .toArray();
}

export interface ScoringPorts {
  readonly service: Service;
  readonly checkpoint: Checkpoint;
}

export async function askBatches([batch, ...rest]: readonly Batch[], ports: ScoringPorts): Promise<Result<undefined>> {
  if (batch === undefined) {
    return { ok: true, value: undefined };
  }
  const scores = await ports.service.ask(batch);
  if (!scores.ok) {
    return scores;
  }
  const saved = ports.checkpoint.save(batch, scores.value);
  return saved.ok ? askBatches(rest, ports) : saved;
}

/** Throws on an unanswered triple: every batch is finished when this runs. */
export function storedScores(asks: readonly Ask[], checkpoint: Checkpoint): (triple: Triple) => Scores {
  const byKey = new Map(asks.map((ask) => [ask.triple.key, checkpoint.find(ask)]));
  return ({ key }) => {
    const scores = byKey.get(key);
    if (scores === undefined) {
      throw new Error(`no answer for ${key}`);
    }
    return scores;
  };
}
