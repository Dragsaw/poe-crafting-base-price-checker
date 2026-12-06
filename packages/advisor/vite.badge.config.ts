import nodePath from 'node:path';

import { defineConfig } from 'vite';

// The Badge renderer. `base: './'` keeps its asset URLs relative, as `loadFile` serves it from disk.
export default defineConfig({
  root: nodePath.join(import.meta.dirname, 'src/badge'),
  base: './',
  build: {
    outDir: nodePath.join(import.meta.dirname, 'dist/badge'),
    emptyOutDir: true,
    target: 'chrome140',
  },
});
