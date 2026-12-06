import { array, load, sizeof, struct } from 'koffi';

import type { ForegroundWindowPort } from './ports/foreground-window.ts';

const TH32CS_SNAPPROCESS = 2;
const INVALID_HANDLE_VALUE = -1;

const PROCESSENTRY32W = struct('PROCESSENTRY32W', {
  dwSize: 'uint32',
  cntUsage: 'uint32',
  th32ProcessID: 'uint32',
  th32DefaultHeapID: 'uintptr',
  th32ModuleID: 'uint32',
  cntThreads: 'uint32',
  th32ParentProcessID: 'uint32',
  pcPriClassBase: 'int32',
  dwFlags: 'uint32',
  szExeFile: array('char16_t', 260, 'String'),
});

interface ProcessEntry {
  dwSize: number;
  th32ProcessID?: number;
  szExeFile?: string;
}

/**
 * The foreground window's process image name, from the window owner's pid and a Toolhelp process
 * snapshot. It never opens the process (AD-41). The last pid and its name are cached.
 */
export function createForegroundWin32(): ForegroundWindowPort {
  const user32 = load('user32.dll');
  const kernel32 = load('kernel32.dll');
  const getForegroundWindow = user32.func('intptr __stdcall GetForegroundWindow()') as () => number;
  const getWindowThreadProcessId = user32.func(
    'uint32 __stdcall GetWindowThreadProcessId(intptr hWnd, _Out_ uint32 *lpdwProcessId)',
  ) as (hWnd: number, processId: number[]) => number;
  const createSnapshot = kernel32.func('intptr __stdcall CreateToolhelp32Snapshot(uint32 dwFlags, uint32 th32ProcessID)') as (
    flags: number,
    processId: number,
  ) => number;
  const processFirst = kernel32.func('bool __stdcall Process32FirstW(intptr hSnapshot, _Inout_ PROCESSENTRY32W *lppe)') as (
    snapshot: number,
    entry: ProcessEntry,
  ) => boolean;
  const processNext = kernel32.func('bool __stdcall Process32NextW(intptr hSnapshot, _Inout_ PROCESSENTRY32W *lppe)') as (
    snapshot: number,
    entry: ProcessEntry,
  ) => boolean;
  const closeHandle = kernel32.func('bool __stdcall CloseHandle(intptr hObject)') as (handle: number) => boolean;
  const entrySize = sizeof(PROCESSENTRY32W);

  function imageNameOf(processId: number): string | undefined {
    const snapshot = createSnapshot(TH32CS_SNAPPROCESS, 0);
    if (snapshot === INVALID_HANDLE_VALUE) {
      return undefined;
    }
    try {
      const entry: ProcessEntry = { dwSize: entrySize };
      for (let isFound = processFirst(snapshot, entry); isFound; isFound = processNext(snapshot, entry)) {
        if (entry.th32ProcessID === processId) {
          return entry.szExeFile;
        }
        entry.dwSize = entrySize;
      }
      return undefined;
    } finally {
      closeHandle(snapshot);
    }
  }

  let cached: { readonly processId: number; readonly name: string } | undefined;
  return {
    imageName() {
      // With no foreground window, the owner pid reads as 0.
      const processId = [0];
      getWindowThreadProcessId(getForegroundWindow(), processId);
      const id = processId[0] ?? 0;
      if (id === 0) {
        return;
      }
      if (cached?.processId === id) {
        return cached.name;
      }
      // A failed lookup is not cached, so the next tap looks the pid up again.
      const name = imageNameOf(id);
      cached = name === undefined ? undefined : { processId: id, name };
      return name;
    },
  };
}
