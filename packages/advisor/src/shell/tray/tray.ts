import { app, Menu, nativeImage, shell, Tray } from 'electron';

import { trayWords } from '../../domain/badge-copy.ts';

/**
 * The provisional tray (OQ-35): tooltip, Local Data version, the log folder, quit. It reads the
 * version when the player points at it or opens it, so a later swap shows. The caller keeps the
 * returned `Tray`: a collected one disappears from the taskbar.
 */
export function createTray(iconPath: string, logFolder: string, localDataVersion: () => string | undefined): Tray {
  const tray = new Tray(nativeImage.createFromPath(iconPath));
  const words = () => trayWords(localDataVersion());
  const showMenu = (): void => {
    const current = words();
    tray.popUpContextMenu(
      Menu.buildFromTemplate([
        { label: current.localData, enabled: false },
        { type: 'separator' },
        {
          label: current.openLogFolder,
          click: () => {
            void shell.openPath(logFolder);
          },
        },
        {
          label: current.quit,
          click: () => {
            app.quit();
          },
        },
      ]),
    );
  };
  tray.setToolTip(words().tooltip);
  tray.on('mouse-move', () => {
    tray.setToolTip(words().tooltip);
  });
  tray.on('click', showMenu);
  tray.on('right-click', showMenu);
  return tray;
}
