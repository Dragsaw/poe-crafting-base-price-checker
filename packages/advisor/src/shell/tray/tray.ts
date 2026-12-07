import { app, Menu, nativeImage, shell, Tray } from 'electron';

import { trayWords } from '../../domain/badge-copy.ts';

/** The provisional tray (OQ-35): tooltip, Local Data version, the log folder, quit. */
export interface AdvisorTray {
  /** `localData` is the version in use, `undefined` for none. */
  update(localData: string | undefined): void;
}

/** The caller keeps the returned object: a collected `Tray` disappears from the taskbar. */
export function createTray(iconPath: string, logFolder: string): AdvisorTray & { readonly tray: Tray } {
  const tray = new Tray(nativeImage.createFromPath(iconPath));
  const update = (localData: string | undefined): void => {
    const words = trayWords(localData);
    tray.setToolTip(words.tooltip);
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: words.localData, enabled: false },
        { type: 'separator' },
        {
          label: words.openLogFolder,
          click: () => {
            void shell.openPath(logFolder);
          },
        },
        {
          label: words.quit,
          click: () => {
            app.quit();
          },
        },
      ]),
    );
  };
  update(undefined);
  return { tray, update };
}
