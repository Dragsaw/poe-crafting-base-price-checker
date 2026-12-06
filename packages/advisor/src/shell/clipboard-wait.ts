import type { ClipboardPort } from './ports/clipboard.ts';
import type { ClockPort } from './ports/clock.ts';

/** AD-34's clipboard timeout, measured from copy-sent [ASSUMPTION: A-1]. */
export const CLIPBOARD_TIMEOUT_MS = 150;

export interface ClipboardChange {
  readonly text: string;
  readonly changedAt: number;
}

/**
 * Polls the sequence number until it moves past `before` and the text is not empty. The text is
 * read once per change, never before one. `undefined` once the timeout has passed.
 */
export async function waitForClipboard(
  clipboard: ClipboardPort,
  clock: ClockPort,
  before: number,
  sentAt: number,
): Promise<ClipboardChange | undefined> {
  let seen = before;
  for (;;) {
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose: each poll reads the state after the last
    await clock.nextPoll();
    const now = clock.now();
    if (now - sentAt > CLIPBOARD_TIMEOUT_MS) {
      return undefined;
    }
    const sequence = clipboard.sequenceNumber();
    if (sequence === seen) {
      continue;
    }
    seen = sequence;
    // eslint-disable-next-line no-await-in-loop -- one read per change, before the next poll
    const text = await clipboard.readText();
    if (text !== '') {
      return { text, changedAt: now };
    }
  }
}
