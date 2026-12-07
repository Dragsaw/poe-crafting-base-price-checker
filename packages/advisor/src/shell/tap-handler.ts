import { badgeContentOf } from '../domain/badge-content.ts';
import { isStale, type LocalData } from '../domain/local-data.ts';
import type { AdvisorIndices } from '../domain/sell-index.ts';
import type { SettingsLineState } from '../domain/settings-line-state.ts';
import { decideTap, type TapInputs } from '../domain/verdict-assembly.ts';
import { shouldKeepItemText, type TapOutcome } from '../domain/verdict.ts';
import type { BadgePool } from './badge-pool.ts';
import { waitForClipboard } from './clipboard-wait.ts';
import { isGameImage } from './game-window.ts';
import type { ClipboardPort } from './ports/clipboard.ts';
import type { Cancel, ClockPort } from './ports/clock.ts';
import type { CopyKeyPort } from './ports/copy-key.ts';
import type { ForegroundWindowPort } from './ports/foreground-window.ts';
import type { KeyEvent } from './ports/keyboard-hook.ts';
import type { ModifierStatePort } from './ports/modifier-state.ts';
import type { TapLogStorePort } from './ports/tap-log-store.ts';
import { createTapEdge } from './tap-edge.ts';
import { type CopySkip, formatTapRecord, type TapRecordInput } from './tap-record.ts';

export interface TapPorts {
  readonly copyKey: CopyKeyPort;
  readonly clipboard: ClipboardPort;
  readonly foreground: ForegroundWindowPort;
  readonly modifiers: ModifierStatePort;
  readonly clock: ClockPort;
  readonly badges: BadgePool;
  readonly log: TapLogStorePort;
  readonly localData: { current(): LocalData<AdvisorIndices> | undefined };
  readonly settings: { read(): Promise<SettingsLineState> };
}

/** `text` is the copied Item Text, `undefined` when the copy brought none. */
type CopyResult = Pick<TapRecordInput, 'copySent' | 'clipboardChange' | 'copySkipped'> & { readonly text: string | undefined };

function isGameInFront(foreground: ForegroundWindowPort): boolean {
  try {
    const image = foreground.imageName();
    return image !== undefined && isGameImage(image);
  } catch {
    return false;
  }
}

function isCtrlDown(modifiers: ModifierStatePort): boolean {
  try {
    return modifiers.isCtrlDown();
  } catch {
    return false;
  }
}

/**
 * A queued tap can reach its send after the player alt-tabbed or let go of Ctrl, and the hook's
 * Ctrl flag can stick after a missed key-up; the copy keystroke sends no Ctrl (INV-1, INV-2).
 */
function skipAtSend(ports: TapPorts): CopySkip | undefined {
  if (!isGameInFront(ports.foreground)) {
    return 'game-not-in-front';
  }
  return isCtrlDown(ports.modifiers) ? undefined : 'ctrl-released';
}

/** One copy, never retried (INV-1); every port error ends the tap as *no item text*. */
async function copyOnce(ports: TapPorts): Promise<CopyResult> {
  let copySent: number | undefined;
  try {
    const copySkipped = skipAtSend(ports);
    if (copySkipped !== undefined) {
      return { copySent, clipboardChange: undefined, text: undefined, copySkipped };
    }
    const before = ports.clipboard.sequenceNumber();
    ports.copyKey.send();
    copySent = ports.clock.now();
    const change = await waitForClipboard(ports.clipboard, ports.clock, before, copySent);
    return change === undefined
      ? { copySent, clipboardChange: undefined, text: undefined }
      : { copySent, clipboardChange: change.changedAt, text: change.text };
  } catch {
    return { copySent, clipboardChange: undefined, text: undefined };
  }
}

interface TapStart {
  readonly at: string;
  readonly t0: number;
  readonly appVersion: string;
}

/** Waits for the previous tap's clipboard section, so each reads its own sequence number. */
async function copyAfter(previous: Promise<unknown>, ports: TapPorts): Promise<CopyResult> {
  await previous;
  return copyOnce(ports);
}

/**
 * INV-7 leaves 50 ms past A-1's 150 ms clipboard timeout for parse, decide and show. The read starts at
 * the key-down beside the copy, so this bound adds nothing to a tap whose copy takes as long.
 */
const SETTINGS_READ_TIMEOUT_MS = 50;

/** A read past the bound is logged apart and decided as *Settings Line unreadable*. */
type SettingsRead = SettingsLineState | { readonly kind: 'timed-out' };

async function readOrUnreadable(ports: TapPorts): Promise<SettingsLineState> {
  try {
    return await ports.settings.read();
  } catch {
    return { kind: 'unreadable' };
  }
}

/** Started at the key-down beside the copy (AD-37); never rejects, and its timer is cleared once it settles. */
async function readSettings(ports: TapPorts): Promise<SettingsRead> {
  let cancel: Cancel | undefined;
  const timedOut = new Promise<SettingsRead>((resolve) => {
    cancel = ports.clock.schedule(SETTINGS_READ_TIMEOUT_MS, () => {
      resolve({ kind: 'timed-out' });
    });
  });
  try {
    return await Promise.race([readOrUnreadable(ports), timedOut]);
  } finally {
    cancel?.();
  }
}

/** In-memory only (INV-6). */
function currentLocalData(ports: TapPorts): LocalData<AdvisorIndices> | undefined {
  try {
    return ports.localData.current();
  } catch {
    return undefined;
  }
}

/** A step that throws is a named No-Verdict, never a crash or a silent drop (INV-15). */
function decideOrError(inputs: TapInputs): { readonly outcome: TapOutcome; readonly error?: string } {
  try {
    return { outcome: decideTap(inputs) };
  } catch (error) {
    return { outcome: 'tap-error', error: error instanceof Error ? error.message : String(error) };
  }
}

async function finishTap(ports: TapPorts, start: TapStart, copied: Promise<CopyResult>, settingsRead: Promise<SettingsRead>): Promise<void> {
  try {
    const { text, ...copy } = await copied;
    const localData = currentLocalData(ports);
    const settings = await settingsRead;
    const decided: SettingsLineState = settings.kind === 'timed-out' ? { kind: 'unreadable' } : settings;
    const { outcome, error } = decideOrError({ text, localData, settings: decided });
    const isMarkedStale = localData !== undefined && isStale(localData.fetchedAt, start.at);
    const badgeShown = await ports.badges.show(badgeContentOf(outcome, isMarkedStale));
    const itemText = shouldKeepItemText(outcome) ? text : undefined;
    await ports.log.append(
      formatTapRecord({ ...start, ...copy, outcome, badgeShown, localData: localData?.version, stale: isMarkedStale, settings, itemText, error }),
    );
  } catch {
    // A lost log line must not take the tap down; the Badge is already on screen.
  }
}

/**
 * AD-34's tap path: edge and foreground gate at the key-down, one copy, clipboard change, Badge,
 * AD-42 line. Only the clipboard section runs one tap at a time; a Badge paint or a log write
 * never delays the next copy. The returned listener never rejects.
 */
export function createTapHandler(ports: TapPorts, appVersion: string): (event: KeyEvent) => Promise<void> {
  const isTap = createTapEdge();
  let clipboardSection: Promise<unknown> = Promise.resolve();
  return (event) => {
    if (!isTap(event)) {
      return Promise.resolve();
    }
    const t0 = ports.clock.now();
    if (!isGameInFront(ports.foreground)) {
      return Promise.resolve();
    }
    const settingsRead = readSettings(ports);
    const copied = copyAfter(clipboardSection, ports);
    clipboardSection = copied;
    return finishTap(ports, { at: ports.clock.isoNow(), t0, appVersion }, copied, settingsRead);
  };
}
