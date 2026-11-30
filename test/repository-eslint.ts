import { fileURLToPath } from 'node:url';

import { ESLint } from 'eslint';

// One instance per worker of the `eslint-config` Vitest project, which reuses its worker, so the
// plugin graph of `eslint.config.mjs` (thousands of modules) loads once per run (issue #201).
// Virtual probe files are outside every tsconfig, so the type-aware block must stay off.
process.env.LINT_FAST = '1';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

/** A wide margin over the measured cold load (`docs/stories/archive/plan-gh-201-eslint-test-cold-load.md`). */
export const WARM_UP_TIMEOUT_MS = 60_000;

async function loadRepositoryEslint(): Promise<ESLint> {
  const eslint = new ESLint({ cwd: REPO_ROOT });
  await eslint.calculateConfigForFile('eslint.config.mjs');
  return eslint;
}

/** The repo-config ESLint instance with its config loaded. Await it in `beforeAll` first. */
export const warmRepositoryEslint = ((): (() => Promise<ESLint>) => {
  let instance: Promise<ESLint> | undefined;
  return async () => {
    instance ??= loadRepositoryEslint();
    try {
      return await instance;
    } catch (error) {
      // A failed load is not kept, so each file of the shared worker can retry it.
      instance = undefined;
      throw error;
    }
  };
})();
