import type { BadgeContent } from '../domain/badge-content.ts';
import type { BadgePool } from './badge-pool.ts';
import { waitForClipboard } from './clipboard-wait.ts';
import { isGameImage } from './game-window.ts';
import type { ClipboardPort } from './ports/clipboard.ts';
import type { ClockPort } from './ports/clock.ts';
import type { CopyKeyPort } from './ports/copy-key.ts';
import type { ForegroundWindowPort } from './ports/foreground-window.ts';
import type { KeyEvent } from './ports/keyboard-hook.ts';
import type { TapLogStorePort } from './ports/tap-log-store.ts';
import { createTapEdge } from './tap-edge.ts';
import { formatTapRecord, type TapRecordInput } from './tap-record.ts';

export interface TapPorts {
  readonly copyKey: CopyKeyPort;
  readonly clipboard: ClipboardPort;
  readonly foreground: ForegroundWindowPort;
  readonly clock: ClockPort;
  readonly badges: BadgePool;
  readonly log: TapLogStorePort;
}

type CopyResult = Pick<TapRecordInput, 'copySent' | 'clipboardChange' | 'outcome'>;

function isGameInFront(foreground: ForegroundWindowPort): boolean {
  try {
    const image = foreground.imageName();
    return image !== undefined && isGameImage(image);
  } catch {
    return false;
  }
}

/** One copy, never retried (INV-1); every port error ends the tap as *no item text*. */
async function copyOnce(ports: TapPorts): Promise<CopyResult> {
  let copySent: number | undefined;
  try {
    const before = ports.clipboard.sequenceNumber();
    ports.copyKey.send();
    copySent = ports.clock.now();
    const change = await waitForClipboard(ports.clipboard, ports.clock, before, copySent);
    return change === undefined
      ? { copySent, clipboardChange: undefined, outcome: 'no-item-text' }
      : { copySent, clipboardChange: change.changedAt, outcome: 'empty' };
  } catch {
    return { copySent, clipboardChange: undefined, outcome: 'no-item-text' };
  }
}

const badgeContentOf = (outcome: TapRecordInput['outcome']): BadgeContent =>
  outcome === 'empty' ? { kind: 'empty' } : { kind: 'no-verdict', cause: outcome };

async function runTap(ports: TapPorts, t0: number, appVersion: string): Promise<void> {
  if (!isGameInFront(ports.foreground)) {
    return;
  }
  const at = ports.clock.isoNow();
  const copy = await copyOnce(ports);
  const badgeShown = await ports.badges.show(badgeContentOf(copy.outcome));
  const line = formatTapRecord({ at, t0, ...copy, badgeShown, appVersion });
  try {
    await ports.log.append(line);
  } catch {
    // A lost log line must not take the tap down; the Badge is already on screen.
  }
}

async function runAfter(before: Promise<void>, ports: TapPorts, t0: number, appVersion: string): Promise<void> {
  await before;
  try {
    await runTap(ports, t0, appVersion);
  } catch {
    // Unreachable by construction; a tap must never throw out of the hook callback.
  }
}

/**
 * AD-34's tap path: edge, foreground gate, one copy, clipboard change, Badge, AD-42 line.
 * Taps run one after another, so each reads its sequence number after the last tap's change.
 * The returned listener never rejects; it resolves once the tap's log line is written.
 */
export function createTapHandler(ports: TapPorts, appVersion: string): (event: KeyEvent) => Promise<void> {
  const isTap = createTapEdge();
  let previous: Promise<void> = Promise.resolve();
  return (event) => {
    if (!isTap(event)) {
      return Promise.resolve();
    }
    previous = runAfter(previous, ports, ports.clock.now(), appVersion);
    return previous;
  };
}
