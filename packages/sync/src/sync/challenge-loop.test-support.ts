export const HOUR_MS = 3_600_000;

export interface Sent {
  readonly hour: number;
  readonly hasCookie: boolean;
  readonly isSearch: boolean;
  readonly isChallenged: boolean;
}

/** `hour` counts from the start, `nth` counts the cookie requests from 1. */
export type IsChallenged = (request: { readonly isSearch: boolean; readonly hour: number; readonly nth: number }) => boolean;

/** Answered searches in each 6 h of four days. */
export function answeredPer6h(sent: readonly Sent[]): number[] {
  return Array.from({ length: 16 }, (_, index) =>
    sent.filter(({ hour, isSearch, isChallenged }) => isSearch && !isChallenged && Math.floor(hour / 6) === index).length,
  );
}

/** Answered searches in each of the four days. */
export function answeredPerDay(sent: readonly Sent[]): number[] {
  const answered = answeredPer6h(sent);
  return [0, 4, 8, 12].map((from) => answered.slice(from, from + 4).reduce((sum, count) => sum + count, 0));
}

/** One challenge at the first cookie request at or after each of `hours`. */
export function challengedAt(...hours: readonly number[]): IsChallenged {
  const due = [...hours];
  return ({ hour }) => {
    if (due.length === 0 || hour < (due[0] ?? 0)) {
      return false;
    }
    due.shift();
    return true;
  };
}

export const challengeHours = (sent: readonly Sent[]): number[] => sent.filter(({ isChallenged }) => isChallenged).map(({ hour }) => hour);

export function loopOf(sent: readonly Sent[]) {
  const at = challengeHours(sent);
  return {
    isRepeated: at.length >= 2,
    isTwoIn24h: at.slice(2).every((hour, index) => hour - (at[index] ?? 0) >= 24),
    // Two pauses of 6 h leave half of each day, at the logged-out rate of about 18 in 6 h (AD-45).
    isPricing: answeredPerDay(sent).every((count) => count >= 33),
  };
}

export const BOUNDED_LOOP = { isRepeated: true, isTwoIn24h: true, isPricing: true };
