import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import { afterAll, expect, it } from 'vitest';

import { prepare } from './inputs.ts';
import { DEFAULT_PATHS } from './jewels-curate.ts';
import { QUESTIONS } from './questions.ts';

const directory = mkdtempSync(nodePath.join(tmpdir(), 'jewels-data-'));
afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

// The checks of a real run, so a new stat is valid as soon as the live Weights File and catalogue have it.
it('accepts pools.json, exceptions.json and the calibration cases with the live data', () => {
  // The operator's own checkpoint is no invariant of the repository.
  const paths = { ...DEFAULT_PATHS, checkpoint: nodePath.join(directory, 'checkpoint.json') };
  const inputs = prepare(paths, QUESTIONS, () => ({ ok: true, value: undefined }));
  const message = 'The curation inputs do not fit the live data/. The page does not deploy until this is corrected: AGENT-WORKFLOW.md, A new Weights File.';
  expect(inputs.ok ? '' : inputs.error, message).toBe('');
});
