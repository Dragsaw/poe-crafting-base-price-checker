import { uIOhook, UiohookKey } from 'uiohook-napi';

/**
 * AD-41's one input module. Sends the game's copy keystroke (GM-41) once: Alt down, C, Alt up.
 * The player still holds Ctrl from Ctrl+A, so no Ctrl is sent: a synthetic Ctrl up would end the
 * held Ctrl of an inventory sweep. Only the tap handler calls this, through `main.ts`.
 */
export function sendCopyKeystroke(): void {
  uIOhook.keyToggle(UiohookKey.Alt, 'down');
  try {
    uIOhook.keyTap(UiohookKey.C);
  } finally {
    uIOhook.keyToggle(UiohookKey.Alt, 'up');
  }
}
