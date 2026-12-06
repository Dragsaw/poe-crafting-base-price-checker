import nodePath from 'node:path';

import { app } from 'electron';

import packageJson from '../../package.json' with { type: 'json' };
import { APP_NAME } from './app-identity.ts';
import { createBadgeDisplayElectron } from './badge-display-electron.ts';
import { BADGE_POOL_SIZE, createBadgePool } from './badge-pool.ts';
import { createClipboardWin32 } from './clipboard-win32.ts';
import { createPerformanceClock } from './clock-performance.ts';
import { sendCopyKeystroke } from './copy-key.ts';
import { createForegroundWin32 } from './foreground-win32.ts';
import { createKeyboardHookUiohook } from './keyboard-hook-uiohook.ts';
import { createModifierStateWin32 } from './modifier-state-win32.ts';
import { createTapHandler } from './tap-handler.ts';
import { createTapLogFile } from './tap-log-file.ts';

// Composition root. `electron dist/main.cjs` has no package.json beside it, so the name and the
// `userData` folder are set here, before ready, and the version comes from the bundled manifest.
app.setName(APP_NAME);
app.setPath('userData', nodePath.join(app.getPath('appData'), APP_NAME));

function start(): void {
  const clock = createPerformanceClock();
  const display = createBadgeDisplayElectron(
    BADGE_POOL_SIZE,
    {
      preload: nodePath.join(import.meta.dirname, 'preload.cjs'),
      page: nodePath.join(import.meta.dirname, 'badge', 'index.html'),
    },
    () => performance.now(),
  );
  const userData = app.getPath('userData');
  const handleKey = createTapHandler(
    {
      copyKey: { send: sendCopyKeystroke },
      clipboard: createClipboardWin32(),
      foreground: createForegroundWin32(),
      modifiers: createModifierStateWin32(),
      clock,
      badges: createBadgePool(display, clock),
      log: createTapLogFile(userData),
    },
    packageJson.version,
  );
  const hook = createKeyboardHookUiohook();
  hook.start((event) => {
    void handleKey(event);
  });
  app.on('will-quit', () => {
    hook.stop();
  });
  if (!app.isPackaged) {
    process.stdout.write(`advisor: hook started, ${BADGE_POOL_SIZE} Badge windows, tap log in ${userData}\n`);
  }
}

// A failed start would leave the app running with no hook and no Badge, so it exits instead.
async function launch(): Promise<void> {
  try {
    await app.whenReady();
    start();
  } catch (error) {
    process.stderr.write(`advisor: start failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
    app.exit(1);
  }
}

if (app.requestSingleInstanceLock()) {
  // The Badge windows are never closed, so this only keeps a closed one from ending the app.
  app.on('window-all-closed', () => {});
  void launch();
} else {
  app.quit();
}
