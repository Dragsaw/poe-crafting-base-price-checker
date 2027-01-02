/** When a failed entry is done, when the next attempt is a control, and when the site is given a rest (AD-9); pure. */

/** Different entries that fail in a row before the next attempt is a control. */
const FAILURES_BEFORE_CONTROL = 2;
/** Refused or unreadable answers in one process before the safety stop. */
export const UNUSABLE_ANSWERS_BEFORE_STOP = 10;

/** `unusable`: refused or unreadable. `unanswered`: no answer, or another error of the step. */
type FailureKind = 'unusable' | 'unanswered';

/** `pinned` is row 1, which no pass holds; a `control` is in neither row. */
export type VisitRow = 'pinned' | 'rotation' | 'control';

export interface FailureCounts {
  /** The entries that failed with no answered attempt since. */
  readonly series: ReadonlySet<string>;
  /** The entries whose next failure with no answer ends their pass. */
  readonly failedOnce: ReadonlySet<string>;
  readonly unusableAnswers: number;
  /** The pinned entries that failed since the last answer in the rotation: a control shows nothing about the order. */
  readonly heldBack: ReadonlySet<string>;
}

/** A session owns one object for all its chunks. No file holds it. */
export interface EntryFailures {
  counts: FailureCounts;
}

export function createEntryFailures(): EntryFailures {
  return { counts: { series: new Set(), failedOnce: new Set(), unusableAnswers: 0, heldBack: new Set() } };
}

export function isControlDue({ series }: FailureCounts): boolean {
  return series.size >= FAILURES_BEFORE_CONTROL;
}

export interface FailedAttempt {
  readonly key: string;
  readonly kind: FailureKind;
  readonly row: VisitRow;
}

export interface FailureDecision {
  readonly counts: FailureCounts;
  readonly isDone: boolean;
  /** The entries that are open again in this pass. */
  readonly reopened: readonly string[];
  readonly isStop: boolean;
}

const without = (keys: ReadonlySet<string>, removed: ReadonlySet<string>): ReadonlySet<string> => keys.difference(removed);

export function countsAfterAnswer(counts: FailureCounts, key: string, row: VisitRow): FailureCounts {
  return {
    ...counts,
    series: new Set(),
    failedOnce: without(counts.failedOnce, new Set([key])),
    heldBack: row === 'rotation' ? new Set() : counts.heldBack,
  };
}

function afterStop(counts: FailureCounts): FailureCounts {
  return { ...counts, series: new Set(), unusableAnswers: 0 };
}

/** The site fails for each entry. A series with no stop stays, so the next attempt is a control too. */
function afterFailedControl(counts: FailureCounts, kind: FailureKind): FailureDecision {
  const isStop = kind === 'unusable';
  const open = { ...counts, failedOnce: without(counts.failedOnce, counts.series) };
  return { counts: isStop ? afterStop(open) : open, isDone: false, reopened: [...counts.series], isStop };
}

export function decideFailure(before: FailureCounts, { key, kind, row }: FailedAttempt): FailureDecision {
  const isUnusable = kind === 'unusable';
  const counted: FailureCounts = {
    ...before,
    series: new Set([...before.series, key]),
    unusableAnswers: before.unusableAnswers + (isUnusable ? 1 : 0),
    heldBack: row === 'pinned' ? new Set([...before.heldBack, key]) : before.heldBack,
  };
  if (row === 'control') {
    return afterFailedControl(counted, kind);
  }
  const isDone = row !== 'pinned' && (isUnusable || before.failedOnce.has(key));
  const failedOnce = isDone ? without(before.failedOnce, new Set([key])) : new Set([...before.failedOnce, key]);
  // A control was due and no entry could be one.
  const isSeriesUntested = isControlDue(before);
  const isStop = isUnusable && (isSeriesUntested || counted.unusableAnswers >= UNUSABLE_ANSWERS_BEFORE_STOP);
  const counts = { ...counted, failedOnce };
  return { counts: isStop ? afterStop(counts) : counts, isDone, reopened: [], isStop };
}
