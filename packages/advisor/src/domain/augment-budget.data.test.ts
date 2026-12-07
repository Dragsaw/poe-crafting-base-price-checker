import { describe, expect, it } from 'vitest';

import { validateArtifacts } from '../shell/local-data/artifacts.ts';
import { JEWEL, present } from '../shell/test-support/verdict-fixtures.ts';
import { augmentIndexOf } from './augment-index.ts';
import { type LocalData, localDataOf } from './local-data.ts';
import { type AdvisorIndices, buildAdvisorIndices } from './sell-index.ts';
import { decideTap } from './verdict-assembly.ts';

// AD-34 leaves 50 ms of INV-7's 0.2 s for parse, decide and show. A gross gate only: `pnpm check`
// runs this beside other stages, and OKR-2 itself is `latency.ts`'s p95 in the live game (E03-REQ-07).
const BUDGET_MS = 50;
const SAMPLES = 5;
/** The Settings Line that `present()` holds. */
const LINE = { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 } as const;
// Each sample validates and indexes the whole set outside the timed region: about 1 s apiece.
const SETUP_TIMEOUT_MS = 60_000;
// `deploy.yml` sets `off`: runner noise must not block a tick's price deploy (AD-24).
const isTimed = process.env['RANK_BUDGET_TIMING'] !== 'off';

/** One committed `data/` file, unparsed (pnpm test:data). */
async function committed(name: string): Promise<unknown> {
  return ((await import(/* @vite-ignore */ `${import.meta.dirname}/../../../../data/${name}`)) as { default: unknown }).default;
}

const PATHS = {
  dataset: 'dataset.json',
  tracked: 'tracked.json',
  config: 'config.json',
  catalogueStats: 'catalogue/stats.json',
  recipes: 'recipes.json',
  weights: 'weights.json',
} as const;

const raw = Object.fromEntries(await Promise.all(Object.entries(PATHS).map(async ([key, path]) => [key, await committed(path)] as const)));

/** A fresh validation builds new pool objects, so every memo keyed on them, and the augment memo, starts empty. */
function coldLocalData(): LocalData<AdvisorIndices> {
  const validation = validateArtifacts(raw);
  if (!validation.ok) {
    throw new Error(`the committed ${validation.path} was refused: ${validation.reason}`);
  }
  return localDataOf(validation.set, buildAdvisorIndices, '2026-12-07T00:00:00.000Z');
}

describe('a cold one-modifier tap over the committed data/ (E03-REQ-05, INV-7, OKR-2)', () => {
  it('reaches the Verdict rule for the jewel capture, so the timing covers the augment index and one memo fill', { timeout: SETUP_TIMEOUT_MS }, () => {
    const localData = coldLocalData();
    expect(['augment', 'vendor']).toContain(decideTap({ text: JEWEL, localData, settings: present() }));
    expect(augmentIndexOf(localData, LINE).useful.size).toBe(1);
  });

  it.skipIf(!isTimed)('decides inside the budget with the augment index not yet built', () => {
    const samples: number[] = [];
    for (let run = 0; run < SAMPLES; run += 1) {
      const localData = coldLocalData();
      const started = performance.now();
      decideTap({ text: JEWEL, localData, settings: present() });
      samples.push(performance.now() - started);
      expect(augmentIndexOf(localData, LINE).useful.size, 'the timed tap filled the memo').toBe(1);
    }
    const median = samples.toSorted((a, b) => a - b)[Math.floor(SAMPLES / 2)] ?? Infinity;
    expect(median, `samples ms: ${samples.map((ms) => ms.toFixed(1)).join(', ')}`).toBeLessThan(BUDGET_MS);
  }, SETUP_TIMEOUT_MS);
});
