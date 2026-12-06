import { load } from 'koffi';

import type { ModifierStatePort } from './ports/modifier-state.ts';

const VK_CONTROL = 0x11;
const KEY_DOWN_BIT = 0x80_00;

/** Ctrl's async key state from Win32 (either Ctrl key). Reads state only; sends nothing (AD-41). */
export function createModifierStateWin32(): ModifierStatePort {
  const user32 = load('user32.dll');
  const getAsyncKeyState = user32.func('int16 __stdcall GetAsyncKeyState(int vKey)') as (key: number) => number;
  return {
    isCtrlDown: () => (getAsyncKeyState(VK_CONTROL) & KEY_DOWN_BIT) !== 0,
  };
}
