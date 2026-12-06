import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'advisor',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    exclude: ['**/*.data.test.ts', '**/node_modules/**'],
    setupFiles: ['../../test/setup.ts'],
    globalSetup: ['../../test/global-setup.ts'],
  },
});
