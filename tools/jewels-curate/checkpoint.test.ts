import { existsSync, writeFileSync } from 'node:fs';

import { afterEach, expect, it } from 'vitest';

import { tripleOf } from './candidates.ts';
import { loadCheckpoint } from './checkpoint.ts';
import { sandboxPool, SMALL_ARCHETYPE } from './fixture.ts';
import { createAsker, QUESTIONS } from './questions.ts';

const ask = createAsker({ archetypes: [SMALL_ARCHETYPE], textOf: (statId) => statId, texts: QUESTIONS })(
  tripleOf('Ruby', ['explicit.stat_1', 'explicit.stat_2', 'explicit.stat_3']),
);
const SCORES = { no_clash: 0.91, single_build_synergy: 0.5 };

const { open, clear } = sandboxPool();
afterEach(clear);

function load(path: string) {
  const checkpoint = loadCheckpoint(path);
  if (!checkpoint.ok) {
    throw new Error(checkpoint.error);
  }
  return checkpoint.value;
}

it('starts empty without a file, and gives a saved answer to the next load', async () => {
  const { checkpoint } = open().paths;
  const first = load(checkpoint);
  expect(first.find(ask)).toBeUndefined();
  expect(await first.save([ask], new Map([[ask.triple.key, SCORES]]))).toEqual({ ok: true, value: undefined });
  expect(first.find(ask)).toEqual(SCORES);
  expect(load(checkpoint).find(ask)).toEqual(SCORES);
  expect(load(checkpoint).find({ ...ask, checkpointKey: 'another' })).toBeUndefined();
  expect(existsSync(`${checkpoint}.tmp`)).toBe(false);
});

it.each(['{', '[]', '{"answers":{"a":{"no_clash":2,"single_build_synergy":0}}}'])('refuses the corrupt file %s and names it', (text) => {
  const { checkpoint } = open().paths;
  writeFileSync(checkpoint, text);
  expect(loadCheckpoint(checkpoint)).toEqual({ ok: false, error: expect.stringContaining(checkpoint) as unknown });
});
