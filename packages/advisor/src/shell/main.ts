import nodePath from 'node:path';

import { app, type Tray } from 'electron';

import packageJson from '../../package.json' with { type: 'json' };
import { buildAdvisorIndices } from '../domain/sell-index.ts';
import { APP_NAME } from './app-identity.ts';
import { createBadgeDisplayElectron } from './badge-display-electron.ts';
import { BADGE_POOL_SIZE, createBadgePool } from './badge-pool.ts';
import { createClipboardWin32 } from './clipboard-win32.ts';
import { createPerformanceClock } from './clock-performance.ts';
import { sendCopyKeystroke } from './copy-key.ts';
import { createForegroundWin32 } from './foreground-win32.ts';
import { createKeyboardHookUiohook } from './keyboard-hook-uiohook.ts';
import { PAGES_BASE_URL } from './local-data/artifacts.ts';
import { createHttpFetch } from './local-data/http-fetch.ts';
import { createLocalDataHolder, type LocalDataRefreshReport } from './local-data/local-data-holder.ts';
import { createLocalDataCheck, createLocalDataRefresher } from './local-data/local-data-refresher.ts';
import { createLocalDataStoreFile } from './local-data/local-data-store-file.ts';
import type { RefreshTrigger } from './local-data/refresh-record.ts';
import { createModifierStateWin32 } from './modifier-state-win32.ts';
import { resolveFilterPath } from './settings-line/filter-path.ts';
import { createSettingsFileNode } from './settings-line/settings-file-node.ts';
import { createSettingsLineReader } from './settings-line/settings-line-reader.ts';
import { createTapHandler } from './tap-handler.ts';
import { createRefreshLogFile, createTapLogFile } from './tap-log-file.ts';
import { createTray } from './tray/tray.ts';

// Composition root. `electron dist/main.cjs` has no package.json beside it, so the name and the
// `userData` folder are set here, before ready, and the version comes from the bundled manifest.
app.setName(APP_NAME);
app.setPath('userData', nodePath.join(app.getPath('appData'), APP_NAME));

/** The dev run's line for one Local Data check; `local-data.jsonl` holds the full record. */
function describeLocalData(trigger: RefreshTrigger, report: LocalDataRefreshReport & { readonly persisted?: string }): string {
  const { persisted = 'none', fetched } = report;
  const head = trigger === 'start' ? `advisor: Local Data at start ${persisted}` : `advisor: Local Data ${trigger} check`;
  switch (fetched.kind) {
    case 'kept': {
      return `${head}; fetch kept the current set: ${fetched.reason}\n`;
    }
    case 'unchanged': {
      return `${head}; ${fetched.version} unchanged at ${PAGES_BASE_URL}\n`;
    }
    default: {
      const valid = fetched.weights === 'present' ? 'all six artifacts valid' : 'five required artifacts valid, weights.json absent or invalid';
      return `${head}; fetched ${fetched.version} from ${PAGES_BASE_URL}, ${valid}\n`;
    }
  }
}

/** The tray is a convenience: without one the hook and the Badges still run. */
function startTray(logFolder: string, localDataVersion: () => string | undefined): Tray | undefined {
  try {
    return createTray(nodePath.join(import.meta.dirname, 'tray.png'), logFolder, localDataVersion);
  } catch (error) {
    if (!app.isPackaged) {
      process.stderr.write(`advisor: no tray: ${error instanceof Error ? error.message : String(error)}\n`);
    }
    return undefined;
  }
}

function start(filterPath: string): void {
  const clock = createPerformanceClock();
  const userData = app.getPath('userData');
  const localData = createLocalDataHolder({
    http: createHttpFetch(),
    store: createLocalDataStoreFile(userData),
    clock,
    build: buildAdvisorIndices,
    baseUrl: PAGES_BASE_URL,
  });
  const display = createBadgeDisplayElectron(
    BADGE_POOL_SIZE,
    {
      preload: nodePath.join(import.meta.dirname, 'preload.cjs'),
      page: nodePath.join(import.meta.dirname, 'badge', 'index.html'),
    },
    () => performance.now(),
  );
  const handleKey = createTapHandler(
    {
      copyKey: { send: sendCopyKeystroke },
      clipboard: createClipboardWin32(),
      foreground: createForegroundWin32(),
      modifiers: createModifierStateWin32(),
      clock,
      badges: createBadgePool(display, clock),
      log: createTapLogFile(userData),
      localData,
      settings: createSettingsLineReader(createSettingsFileNode(), filterPath),
    },
    packageJson.version,
  );
  const hook = createKeyboardHookUiohook();
  hook.start((event) => {
    void handleKey(event);
  });
  const tray = startTray(userData, () => localData.current()?.version);
  // The start check loads the persisted set before it fetches; a tap never awaits a check (INV-6).
  const refresher = createLocalDataRefresher(
    clock,
    createLocalDataCheck({
      holder: localData,
      clock,
      log: createRefreshLogFile(userData),
      onReport(trigger, report) {
        if (!app.isPackaged) {
          process.stdout.write(describeLocalData(trigger, report));
        }
      },
    }),
  );
  // The listener also keeps the tray referenced for the app's lifetime.
  app.on('will-quit', () => {
    refresher.stop();
    hook.stop();
    tray?.destroy();
  });
  if (!app.isPackaged) {
    process.stdout.write(`advisor: hook started, ${BADGE_POOL_SIZE} Badge windows, tap log in ${userData}, filter ${filterPath}\n`);
  }
  refresher.start();
}

// A failed start would leave the app running with no hook and no Badge, so it exits instead.
async function launch(): Promise<void> {
  try {
    await app.whenReady();
    start(await resolveFilterPath(app.getPath('documents'), app.getPath('userData')));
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
