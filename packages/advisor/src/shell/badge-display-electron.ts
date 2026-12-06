import { BrowserWindow, ipcMain, type Point, screen } from 'electron';

import type { BadgeContent } from '../domain/badge-content.ts';
import type { BadgeMessage } from '../domain/badge-message.ts';
import { BADGE_MESSAGE_CHANNEL, BADGE_PAINTED_CHANNEL } from './badge-channels.ts';
import type { BadgeDisplayPort } from './ports/badge-display.ts';

/** Provisional size and placement relative to the cursor (AD-35, OQ-35). */
const BADGE_WIDTH = 96;
const BADGE_HEIGHT = 32;
const CURSOR_OFFSET = 16;

export interface BadgeWindowFiles {
  readonly preload: string;
  readonly page: string;
}

interface PendingPaint {
  readonly showId: number;
  readonly resolve: (paintedAt: number | undefined) => void;
}

interface BadgeWindow {
  readonly window: BrowserWindow;
  /** Settles when the page has loaded: `true`, or `false` when the load failed. */
  readonly loaded: Promise<boolean>;
}

function createBadgeWindow(files: BadgeWindowFiles): BadgeWindow {
  const window = new BrowserWindow({
    width: BADGE_WIDTH,
    height: BADGE_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    focusable: false,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    webPreferences: {
      preload: files.preload,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  window.setAlwaysOnTop(true, 'screen-saver');
  window.setIgnoreMouseEvents(true);
  return { window, loaded: hasLoaded(window, files.page) };
}

async function hasLoaded(window: BrowserWindow, page: string): Promise<boolean> {
  try {
    await window.loadFile(page);
    return true;
  } catch {
    return false;
  }
}

const clamp = (value: number, low: number, high: number): number => Math.round(Math.max(low, Math.min(value, high)));

/** The cursor plus the offset, clamped so the whole Badge stays inside the display's work area. */
function badgePosition(cursor: Point): Point {
  const area = screen.getDisplayNearestPoint(cursor).workArea;
  return {
    x: clamp(cursor.x + CURSOR_OFFSET, area.x, area.x + area.width - BADGE_WIDTH),
    y: clamp(cursor.y + CURSOR_OFFSET, area.y, area.y + area.height - BADGE_HEIGHT),
  };
}

// A show before the page has loaded would lose its message, so it waits for the load.
async function wasPresented(badge: BadgeWindow, message: BadgeMessage, position: Point): Promise<boolean> {
  if (!(await badge.loaded)) {
    return false;
  }
  badge.window.setPosition(position.x, position.y);
  badge.window.webContents.send(BADGE_MESSAGE_CHANNEL, message);
  badge.window.showInactive();
  return true;
}

/**
 * AD-35's pre-created windows. A show places the window at the cursor in DIP and calls only
 * `showInactive()`: never `show()` or `focus()` (INV-8). It resolves when the renderer reports
 * the paint of this show, with `now()` at receipt.
 */
export function createBadgeDisplayElectron(size: number, files: BadgeWindowFiles, now: () => number): BadgeDisplayPort {
  const badges = Array.from({ length: size }, () => createBadgeWindow(files));
  const pending = new Map<number, PendingPaint>();
  let lastShowId = 0;

  ipcMain.on(BADGE_PAINTED_CHANNEL, (event, showId: unknown) => {
    const slot = badges.findIndex((badge) => badge.window.webContents === event.sender);
    const paint = pending.get(slot);
    if (paint === undefined || paint.showId !== showId) {
      return;
    }
    pending.delete(slot);
    paint.resolve(now());
  });

  return {
    size,
    show(slot: number, content: BadgeContent) {
      const badge = badges[slot];
      if (badge === undefined) {
        return Promise.resolve(undefined);
      }
      pending.get(slot)?.resolve(undefined);
      lastShowId += 1;
      const message: BadgeMessage = { showId: lastShowId, content };
      const painted = new Promise<number | undefined>((resolve) => {
        pending.set(slot, { showId: message.showId, resolve });
      });
      void wasPresented(badge, message, badgePosition(screen.getCursorScreenPoint())).then((isShown) => {
        if (!isShown) {
          pending.get(slot)?.resolve(undefined);
        }
      });
      return painted;
    },
    hide(slot: number) {
      badges[slot]?.window.hide();
    },
  };
}
