import { expect, it } from 'vitest';

import { stashSearches } from './stash-search.ts';
import { committed, committedPool, JEWEL_TYPES, inventedTriples } from './stash-search/stash-test-support.ts';

/** The budget of AD-53 for all six texts, pools included, with a price for each triple and the lowest threshold. */
const BUDGET_MS = 8000;
const MAX_SAMPLES = 3;
// `core` has no Node types, and `import.meta.env` carries no unprefixed variable (AGENT-WORKFLOW.md).
type WithProcess = { readonly process?: { readonly env: Readonly<Record<string, string | undefined>> } };
const isTimed = (globalThis as WithProcess).process?.env['RANK_BUDGET_TIMING'] !== 'off';

it.skipIf(!isTimed)('builds the six texts under the budget', async ({ annotate }) => {
  const data = await committed();
  const samples: number[] = [];
  // Load only adds time, so one sample under the limit proves the cost.
  while (samples.length === 0 || (samples.length < MAX_SAMPLES && Math.min(...samples) >= BUDGET_MS)) {
    const started = Date.now();
    for (const jewelType of JEWEL_TYPES) {
      stashSearches(committedPool(data, jewelType), inventedTriples(data, jewelType), 0);
    }
    samples.push(Date.now() - started);
  }
  const described = `samples ms: ${samples.join(', ')}`;
  await annotate(described);
  expect(Math.min(...samples), described).toBeLessThan(BUDGET_MS);
}, 120_000);
