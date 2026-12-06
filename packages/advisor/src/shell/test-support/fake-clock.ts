import type { Cancel, ClockPort } from '../ports/clock.ts';

interface Timer {
  readonly id: number;
  readonly at: number;
  readonly task: () => void;
}

/** A manual clock: each poll advances it by 1 ms, as the real clock polls on a 1 ms timer. */
export class FakeClock implements ClockPort {
  private timers: Timer[] = [];
  private nextId = 0;
  time: number;

  constructor(start = 1000) {
    this.time = start;
  }

  now(): number {
    return this.time;
  }

  isoNow(): string {
    return '2026-12-06T12:00:00.000Z';
  }

  nextPoll(): Promise<void> {
    this.advance(1);
    return Promise.resolve();
  }

  schedule(ms: number, task: () => void): Cancel {
    this.nextId += 1;
    const id = this.nextId;
    this.timers.push({ id, at: this.time + ms, task });
    return () => {
      this.timers = this.timers.filter((timer) => timer.id !== id);
    };
  }

  /** Moves time forward and runs every timer that falls due, in time order. */
  advance(ms: number): void {
    const target = this.time + ms;
    for (;;) {
      const due = this.timers.filter((timer) => timer.at <= target).toSorted((a, b) => a.at - b.at || a.id - b.id)[0];
      if (due === undefined) {
        break;
      }
      this.timers = this.timers.filter((timer) => timer.id !== due.id);
      this.time = due.at;
      due.task();
    }
    this.time = target;
  }
}
