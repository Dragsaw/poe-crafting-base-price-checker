import { z } from 'zod';

import { readJson, writeAtomically } from '../json-files/json-files.ts';
import type { Result } from '../json-files/result.ts';
import type { Scores } from './decision.ts';
import type { Ask } from './questions.ts';

/** The finished answers of earlier runs, so that a new run repeats no request (AD-52, *Limits*). */

const Probability = z.number().min(0).max(1);

const CheckpointSchema = z.strictObject({
  answers: z.record(z.string(), z.strictObject({ no_clash: Probability, single_build_synergy: Probability })),
});

export interface Checkpoint {
  readonly find: (ask: Ask) => Scores | undefined;
  /** Adds the answers of one request and writes the file. A triple without scores stays unanswered. */
  readonly save: (asks: readonly Ask[], scores: ReadonlyMap<string, Scores>) => Promise<Result<undefined>>;
}

export function loadCheckpoint(path: string): Result<Checkpoint> {
  const read = readJson(path);
  if (!read.ok) {
    return read;
  }
  const parsed = CheckpointSchema.safeParse(read.value === undefined ? { answers: {} } : read.value.data);
  if (!parsed.success) {
    return { ok: false, error: `${path} is not a checkpoint; delete it to ask every question again` };
  }
  const answers = new Map<string, Scores>(Object.entries(parsed.data.answers));
  return {
    ok: true,
    value: {
      find: (ask) => answers.get(ask.checkpointKey),
      save: (asks, scores) => {
        for (const { checkpointKey, triple } of asks) {
          const value = scores.get(triple.key);
          if (value !== undefined) {
            answers.set(checkpointKey, value);
          }
        }
        return writeAtomically(path, `${JSON.stringify({ answers: Object.fromEntries(answers) }, undefined, 2)}\n`);
      },
    },
  };
}
