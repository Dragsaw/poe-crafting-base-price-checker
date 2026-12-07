import { builtinModules } from 'node:module';

import { defineConfig } from 'vite';

// The main-process bundle (AD-33): `@poe/*` and `zod` are inlined, the native and Electron
// packages stay `require` calls. `--mode preload` builds the preload alone: a sandboxed preload
// may require only `electron`, so it must not share a chunk with the main entry.
const EXTERNAL = new Set(['electron', 'koffi', 'uiohook-napi', ...builtinModules]);

export default defineConfig(({ mode }) => {
  const entry = mode === 'preload' ? 'preload' : 'main';
  return {
    root: import.meta.dirname,
    // `assets/` holds the tray icon, copied beside `main.cjs`.
    publicDir: entry === 'main' ? 'assets' : false,
    // `electron dist/main.cjs` runs a CommonJS file, where `import.meta` is not defined.
    define: { 'import.meta.dirname': '__dirname' },
    build: {
      outDir: 'dist',
      emptyOutDir: entry === 'main',
      target: 'node24',
      minify: false,
      ssr: true,
      lib: {
        entry: { [entry]: `src/shell/${entry}.ts` },
        formats: ['cjs'],
        fileName: (_format, name) => `${name}.cjs`,
      },
      rolldownOptions: {
        external: (id) => EXTERNAL.has(id) || id.startsWith('node:'),
      },
    },
    ssr: { noExternal: true },
  };
});
