import type { ClockPort, FilesystemPort } from '@poe/contracts';

import type { ProfileFiles } from '../chunk/sync-profile.ts';
import { inputSignature, isLockFree, withoutOtherProgress } from './session-inputs.ts';
import type { SessionWait } from './session-state.ts';

/** How often a wait polls the local input or lock file: a local read, never a request. */
export const LOCAL_POLL_MS = 5000;

export interface WaitPorts {
  readonly fs: FilesystemPort;
  readonly clock: ClockPort;
  /** A delay that an abort ends at once, resolving (`abortableSleep`). */
  readonly sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  readonly signal: AbortSignal;
  /** Whose input files a wait watches. Defaults to the crafting bases. */
  readonly profile?: ProfileFiles;
}

function remainingMs(until: string, clock: ClockPort): number {
  return Date.parse(until) - Date.parse(clock.now());
}

async function isInputChanged(
  { fs, profile }: WaitPorts,
  signature: string,
  isTimed: boolean,
): Promise<boolean> {
  const now = await inputSignature(fs, profile);
  return isTimed
    ? withoutOtherProgress(now, profile) !== withoutOtherProgress(signature, profile)
    : now !== signature;
}

/** Spends one wait; returns early on an abort. `signature` is what the wait compares against. */
export async function runWait(wait: SessionWait, ports: WaitPorts, signature: string): Promise<void> {
  switch (wait.kind) {
    case 'none': {
      return;
    }
    case 'until': {
      return waitUntil(wait, ports, signature);
    }
    case 'input-change': {
      return waitForInputChange(wait, ports, signature);
    }
    case 'lock': {
      return waitForLock(ports);
    }
  }
}

async function waitUntil(
  wait: Extract<SessionWait, { kind: 'until' }>,
  ports: WaitPorts,
  signature: string,
): Promise<void> {
  const { clock, sleep: pause, signal } = ports;
  /* eslint-disable no-await-in-loop -- polling loop: each pause or probe decides whether the next iteration runs */
  for (;;) {
    const left = remainingMs(wait.until, clock);
    if (left <= 0 || signal.aborted) {
      return;
    }
    await pause(wait.orInputChange ? Math.min(left, LOCAL_POLL_MS) : left, signal);
    if (signal.aborted) {
      return;
    }
    if (wait.orInputChange && (await isInputChanged(ports, signature, true))) {
      return;
    }
  }
  /* eslint-enable no-await-in-loop -- end of the polling loop above */
}

async function waitForInputChange(
  wait: Extract<SessionWait, { kind: 'input-change' }>,
  ports: WaitPorts,
  signature: string,
): Promise<void> {
  const { clock, sleep: pause, signal } = ports;
  /* eslint-disable no-await-in-loop -- polling loop: each pause or probe decides whether the next iteration runs */
  for (;;) {
    const left = wait.until === undefined ? LOCAL_POLL_MS : remainingMs(wait.until, clock);
    if (left <= 0 || signal.aborted) {
      return;
    }
    await pause(Math.min(left, LOCAL_POLL_MS), signal);
    if (signal.aborted || (await isInputChanged(ports, signature, wait.until !== undefined))) {
      return;
    }
  }
  /* eslint-enable no-await-in-loop -- end of the polling loop above */
}

async function waitForLock(ports: WaitPorts): Promise<void> {
  const { fs, clock, sleep: pause, signal } = ports;
  /* eslint-disable no-await-in-loop -- polling loop: each pause or probe decides whether the next iteration runs */
  for (;;) {
    if (signal.aborted || (await isLockFree(fs, clock))) {
      return;
    }
    await pause(LOCAL_POLL_MS, signal);
  }
  /* eslint-enable no-await-in-loop -- end of the polling loop above */
}

export function describeWait(wait: Exclude<SessionWait, { kind: 'none' }>): string {
  switch (wait.kind) {
    case 'until': {
      return `waiting until ${wait.until} (${wait.reason}${wait.orInputChange ? ', or an input file change' : ''})`;
    }
    case 'input-change': {
      return `waiting for an input file under data/ to change (${wait.reason}${
        wait.until === undefined ? '' : `, at most until ${wait.until}`
      })`;
    }
    case 'lock': {
      return `waiting for the lock to be free (${wait.reason})`;
    }
  }
}
