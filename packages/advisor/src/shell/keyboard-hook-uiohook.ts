import { uIOhook, UiohookKey } from 'uiohook-napi';

import type { HookKey, KeyboardHookPort } from './ports/keyboard-hook.ts';

function keyOf(keycode: number): HookKey {
  switch (keycode) {
    case UiohookKey.Ctrl: {
      return 'ctrl-left';
    }
    case UiohookKey.CtrlRight: {
      return 'ctrl-right';
    }
    case UiohookKey.A: {
      return 'a';
    }
    default: {
      return 'other';
    }
  }
}

/** A passive global hook (AD-34): it observes key events and consumes none. */
export function createKeyboardHookUiohook(): KeyboardHookPort {
  return {
    start(listener) {
      uIOhook.on('keydown', (event) => {
        listener({ type: 'down', key: keyOf(event.keycode) });
      });
      uIOhook.on('keyup', (event) => {
        listener({ type: 'up', key: keyOf(event.keycode) });
      });
      uIOhook.start();
    },
    stop() {
      uIOhook.removeAllListeners();
      uIOhook.stop();
    },
  };
}
