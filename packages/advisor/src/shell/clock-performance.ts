import type { ClockPort } from './ports/clock.ts';

/** The real clock: `performance.now()` for tap times (AD-42), a 1 ms timer for clipboard polls. */
export function createPerformanceClock(): ClockPort {
  return {
    now: () => performance.now(),
    isoNow: () => new Date().toISOString(),
    nextPoll: () =>
      new Promise((resolve) => {
        setTimeout(resolve, 1);
      }),
    schedule(ms, task) {
      const timer = setTimeout(task, ms);
      return () => {
        clearTimeout(timer);
      };
    },
  };
}
