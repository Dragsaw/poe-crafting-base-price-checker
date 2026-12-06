import type { KeyEvent } from './ports/keyboard-hook.ts';

/**
 * A Ctrl+A edge detector (AD-34, INV-3): a tap is the key-down of A while either Ctrl is down.
 * Every later key-down of A, key repeat included, is ignored until the key-up of A.
 */
export function createTapEdge(): (event: KeyEvent) => boolean {
  const ctrlDown = { 'ctrl-left': false, 'ctrl-right': false };
  let isAHeld = false;
  return (event) => {
    if (event.key === 'ctrl-left' || event.key === 'ctrl-right') {
      ctrlDown[event.key] = event.type === 'down';
      return false;
    }
    if (event.key !== 'a') {
      return false;
    }
    if (event.type === 'up') {
      isAHeld = false;
      return false;
    }
    if (isAHeld) {
      return false;
    }
    isAHeld = true;
    return ctrlDown['ctrl-left'] || ctrlDown['ctrl-right'];
  };
}
