import { clipboard } from 'electron';
import { load } from 'koffi';

import type { ClipboardPort } from './ports/clipboard.ts';

/** The clipboard sequence number through Win32, and the text through Electron. Never writes (AD-34). */
export function createClipboardWin32(): ClipboardPort {
  const user32 = load('user32.dll');
  const getClipboardSequenceNumber = user32.func('uint32 __stdcall GetClipboardSequenceNumber()') as () => number;
  return {
    sequenceNumber: () => getClipboardSequenceNumber(),
    readText: () => clipboard.readText(),
  };
}
