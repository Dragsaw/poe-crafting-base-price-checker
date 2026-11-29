import { fileURLToPath } from 'node:url';

import { ESLint } from 'eslint';

// One instance per worker of the `eslint-config` Vitest project, which reuses its worker, so the
// plugin graph of `eslint.config.mjs` (thousands of modules) loads once per run (issue #201).
// Virtual probe files are outside every tsconfig, so the type-aware block must stay off.
process.env.LINT_FAST = '1';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The cold load: about 3 s alone, 14 to 17 s while two `pnpm check` runs share the machine. */
export const WARM_UP_TIMEOUT_MS = 60_000;

/** The repo-config ESLint instance with its config loaded. Await it in `beforeAll` first. */
export const warmRepositoryEslint = ((): (() => Promise<ESLint>) => {
  let instance: Promise<ESLint> | undefined;
  return () =>
    (instance ??= (async () => {
      const eslint = new ESLint({ cwd: REPO_ROOT });
      await eslint.calculateConfigForFile('eslint.config.mjs');
      return eslint;
    })());
})();
