import type { ClipboardPort } from '../ports/clipboard.ts';
import type { ClockPort } from '../ports/clock.ts';

/** One scripted clipboard write: at clock time `at`, the number moves by one and the text becomes `text`. */
export interface ClipboardWrite {
  readonly at: number;
  readonly text: string;
}

/** A clipboard whose writes are scripted against the clock. Counts the text reads. */
export class FakeClipboard implements ClipboardPort {
  private readonly clock: ClockPort;
  private readonly writes: ClipboardWrite[];
  private readonly startSequence: number;
  private readonly startText: string;
  reads = 0;

  constructor(clock: ClockPort, writes: readonly ClipboardWrite[] = [], startText = 'what the player copied before') {
    this.clock = clock;
    this.writes = [...writes];
    this.startSequence = 40;
    this.startText = startText;
  }

  private landed(): ClipboardWrite[] {
    const now = this.clock.now();
    return this.writes.filter((write) => write.at <= now);
  }

  /** A write that lands now, as the game's copy does. */
  land(text: string): void {
    this.writes.push({ at: this.clock.now(), text });
  }

  sequenceNumber(): number {
    return this.startSequence + this.landed().length;
  }

  readText(): Promise<string> {
    this.reads += 1;
    return Promise.resolve(this.landed().at(-1)?.text ?? this.startText);
  }
}
