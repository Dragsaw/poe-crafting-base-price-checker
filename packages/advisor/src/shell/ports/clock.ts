export type Cancel = () => void;

export interface ClockPort {
  /** Monotonic milliseconds (`performance.now()`). */
  now(): number;
  /** The wall-clock instant, ISO-8601 UTC. */
  isoNow(): string;
  /** Resolves at the next clipboard poll. */
  nextPoll(): Promise<void>;
  schedule(ms: number, task: () => void): Cancel;
}
