import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import nodePath from 'node:path';

import { Arch, build, Platform } from 'electron-builder';

import { APP_NAME } from '../src/shell/app-identity.ts';

// AD-43's owner build: `pnpm advisor:package` gives one portable, unsigned Windows x64 executable
// under `release/`. `pnpm run bundle` runs first; this stages the bundle beside the two native
// packages, which the bundle keeps as `require` calls, and runs electron-builder over the stage.

const ROOT = nodePath.join(import.meta.dirname, '..');
const RELEASE = nodePath.join(ROOT, 'release');
const STAGE = nodePath.join(RELEASE, 'app');

// eslint-disable-next-line unicorn/no-null -- boundary: electron-builder reads `publish: null` as no provider at all.
const NO_PUBLISH = null;

interface Manifest {
  readonly name: string;
  readonly version: string;
}

const manifestOf = (directory: string): Manifest => JSON.parse(readFileSync(nodePath.join(directory, 'package.json'), 'utf8')) as Manifest;

/** The native packages and their runtime dependencies, from pnpm's store, as real directories. */
function nativePackages(): string[] {
  const koffi = realpathSync(nodePath.join(ROOT, 'node_modules', 'koffi'));
  const uiohook = realpathSync(nodePath.join(ROOT, 'node_modules', 'uiohook-napi'));
  // pnpm links a package's own dependencies beside it; koffi finds its prebuild package there too.
  return [
    koffi,
    realpathSync(nodePath.join(koffi, '..', '@koromix', 'koffi-win32-x64')),
    uiohook,
    realpathSync(nodePath.join(uiohook, '..', 'node-gyp-build')),
  ];
}

function stage(): Manifest {
  const bundle = nodePath.join(ROOT, 'dist');
  if (!existsSync(nodePath.join(bundle, 'main.cjs'))) {
    throw new Error('dist/main.cjs is missing; run `pnpm run bundle` first');
  }
  rmSync(RELEASE, { recursive: true, force: true });
  mkdirSync(STAGE, { recursive: true });
  cpSync(bundle, nodePath.join(STAGE, 'dist'), { recursive: true });
  const dependencies: Record<string, string> = {};
  for (const directory of nativePackages()) {
    const { name, version } = manifestOf(directory);
    dependencies[name] = version;
    cpSync(directory, nodePath.join(STAGE, 'node_modules', name), { recursive: true, dereference: true });
  }
  const { version } = manifestOf(ROOT);
  const manifest = { name: APP_NAME, productName: 'Augment Advisor', version, private: true, main: 'dist/main.cjs', dependencies };
  writeFileSync(nodePath.join(STAGE, 'package.json'), `${JSON.stringify(manifest, undefined, 2)}\n`);
  return manifest;
}

/** `pnpm advisor:setup` leaves the Electron binary here; without it electron-builder downloads the same version. */
function localElectron(): string | undefined {
  const directory = nodePath.join(ROOT, 'node_modules', 'electron', 'dist');
  return existsSync(nodePath.join(directory, 'electron.exe')) ? directory : undefined;
}

async function packageAdvisor(): Promise<void> {
  const { version } = stage();
  const electronVersion = manifestOf(nodePath.join(ROOT, 'node_modules', 'electron')).version;
  const outputs = await build({
    projectDir: STAGE,
    targets: Platform.WINDOWS.createTarget('portable', Arch.x64),
    publish: 'never',
    config: {
      appId: 'local.poe-advisor',
      productName: 'Augment Advisor',
      directories: { output: RELEASE },
      files: ['dist/**/*', 'node_modules/**/*', 'package.json'],
      asarUnpack: ['**/*.node'],
      electronVersion,
      electronDist: localElectron(),
      npmRebuild: false,
      nodeGypRebuild: false,
      buildDependenciesFromSource: false,
      // No publish provider: AD-43 ships no auto-updater.
      publish: NO_PUBLISH,
      win: { signAndEditExecutable: false },
      portable: { artifactName: `augment-advisor-${version}-portable-x64.exe` },
    },
  });
  process.stdout.write(`advisor-package: ${outputs.filter((file) => file.endsWith('.exe')).join(', ')}\n`);
}

if (import.meta.main) {
  try {
    await packageAdvisor();
  } catch (error) {
    process.stderr.write(`advisor-package: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
    process.exitCode = 1;
  }
}
