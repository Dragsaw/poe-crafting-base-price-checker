import { defineConfig } from 'vitest/config';

/** The tests that lint with the real `eslint.config.mjs` through `test/repository-eslint.ts`. */
const ESLINT_CONFIG_TESTS = [
  'test/lint-probes/advisor-input-lint.test.ts',
  'test/core-purity-lint.test.ts',
  'test/css-comment-run-lint.test.ts',
  'test/hand-listed-coverage.test.ts',
];

// Vitest 5 has no `vitest.workspace.ts`: projects are declared here. The inline
// project carries the workspace-level guards, which belong to no package.
export default defineConfig({
  test: {
    projects: [
      'packages/*',
      {
        // The invariants of the live `data/`, run by `pnpm test:data` and
        // excluded from `pnpm test`. Every package project excludes `*.data.test.*`.
        test: {
          name: 'data',
          root: import.meta.dirname,
          include: ['packages/*/src/**/*.data.test.{ts,tsx}', 'tools/jewels-curate/*.data.test.ts'],
          setupFiles: ['./test/setup.ts'],
          globalSetup: ['./test/global-setup.ts'],
        },
      },
      {
        test: {
          name: 'root',
          root: import.meta.dirname,
          include: [
            'test/**/*.test.ts',
            'tools/boundary-check/*.test.ts',
            'tools/check/*.test.ts',
            'tools/currencies-refresh/*.test.ts',
            'tools/deferred-issues/*.test.ts',
            'tools/dev-stop/*.test.ts',
            'tools/dts-specifiers/*.test.ts',
            'tools/entry-guard/*.test.ts',
            'tools/eslint-rules/*.test.ts',
            'tools/jewel-pools/*.test.ts',
            'tools/jewels-curate/*.test.ts',
            'tools/json-files/*.test.ts',
            'tools/lint-on-edit/*.test.ts',
            '.claude/skills/tracked-json/scripts/*.test.ts',
          ],
          exclude: [...ESLINT_CONFIG_TESTS, '**/*.data.test.ts'],
          setupFiles: ['./test/setup.ts'],
          globalSetup: ['./test/global-setup.ts'],
        },
      },
      {
        // One reused worker, so the plugin graph of `eslint.config.mjs` loads once (`test/repository-eslint.ts`).
        // Vitest refuses projects that differ in `maxWorkers` but share a `groupOrder`; this group runs last.
        test: {
          name: 'eslint-config',
          root: import.meta.dirname,
          include: ESLINT_CONFIG_TESTS,
          isolate: false,
          fileParallelism: false,
          maxWorkers: 1,
          sequence: { groupOrder: 1 },
          setupFiles: ['./test/setup.ts'],
          globalSetup: ['./test/global-setup.ts'],
        },
      },
    ],
  },
});
