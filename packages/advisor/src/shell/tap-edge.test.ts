import { describe, expect, it } from 'vitest';

import type { KeyEvent } from './ports/keyboard-hook.ts';
import { createTapEdge } from './tap-edge.ts';

const down = (key: KeyEvent['key']): KeyEvent => ({ type: 'down', key });
const up = (key: KeyEvent['key']): KeyEvent => ({ type: 'up', key });

function taps(events: readonly KeyEvent[]): boolean[] {
  const isTap = createTapEdge();
  return events.map((event) => isTap(event));
}

describe('the Ctrl+A edge (AD-34, INV-3)', () => {
  it('is one tap per key-down of A, key repeat ignored until the key-up', () => {
    expect(taps([down('ctrl-left'), down('a'), down('a'), up('a'), down('a')])).toEqual([false, true, false, false, true]);
  });

  it('accepts either Ctrl, and keeps Ctrl down while the other one is still held', () => {
    expect(
      taps([down('ctrl-right'), down('a'), up('a'), down('ctrl-left'), up('ctrl-right'), down('a')]),
    ).toEqual([false, true, false, false, false, true]);
  });

  it('is no tap without Ctrl, or after Ctrl is released', () => {
    expect(taps([down('a'), up('a'), down('ctrl-left'), up('ctrl-left'), down('a')])).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it('does not tap when Ctrl goes down while A is already held', () => {
    expect(taps([down('a'), down('ctrl-left'), down('a')])).toEqual([false, false, false]);
  });

  it('ignores the injected Alt and C of the copy keystroke', () => {
    expect(taps([down('ctrl-left'), down('a'), down('other'), down('other'), up('other'), up('other'), up('a'), down('a')])).toEqual(
      [false, true, false, false, false, false, false, true],
    );
  });
});
