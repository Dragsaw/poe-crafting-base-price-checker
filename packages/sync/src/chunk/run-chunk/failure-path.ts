import type { DatasetEntry, SyncRunRecord } from '@poe/contracts';

import { LeagueMismatchError, LeagueRequestRejectedError } from '../../league/league-gate.ts';
import { isUnusableAnswer, MalformedRequestError } from '../../pricing/price-entry.ts';
import { isLockHeld } from '../lock.ts';
import type { ChunkSetup } from '../run-chunk.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { decideFailure } from './entry-failures.ts';
import type { FailureDecision } from './entry-failures.ts';
import { failureRecords } from './failure-records.ts';
import { notBeforeAfterAbort } from './not-before.ts';
import { laterInstant, notePause } from './pause-store.ts';
import { publish, saveUnsavedPause } from './publish-artifacts.ts';
import { abandonRun, newRecords } from './run-state.ts';
import type { RunState, Visit } from './run-state.ts';
import { writeReport } from './write-report.ts';

/** The original error is always the one rethrown: a failure-path write fault goes to the log. */
async function attempt<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  what: string,
  write: () => Promise<void>,
): Promise<void> {
  try {
    await write();
  } catch (error) {
    state.log(`sync: ${what} failed on the failure path: ${String(error)}`);
  }
}

/** The entry a `MalformedRequestError` or unexpected body carries, as the step left it (AD-9). */
function failingEntry(error: unknown): DatasetEntry | undefined {
  return isUnusableAnswer(error) ? error.entry : undefined;
}

/** Counts a failure of the entry (AD-9), only while the lock is held. Without an `error` no answer came. */
export function settleFailure<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  { entry, row }: Visit<Entry>,
  error?: unknown,
): FailureDecision | undefined {
  const key = state.profile.keyOf(entry);
  const memory = state.ports.session?.entryFailures;
  if (memory === undefined) {
    if (row !== 'pinned' && error instanceof MalformedRequestError) {
      state.doneByFailure.push(key);
    }
    return undefined;
  }
  const decision = decideFailure(memory.counts, { key, row, kind: isUnusableAnswer(error) ? 'unusable' : 'unanswered' });
  memory.counts = decision.counts;
  state.reopened = decision.reopened;
  if (decision.isDone) {
    state.doneByFailure.push(key);
  }
  return decision;
}

/** The entry's failure, and the pause of a safety stop. */
function settleThrow<Entry extends CuratedEntry>(state: RunState<Entry>, error: unknown): void {
  if (state.current === undefined || settleFailure(state, state.current, error)?.isStop !== true) {
    return;
  }
  const until = notBeforeAfterAbort(state.ports.clock.now());
  state.log(`sync: safety stop: too many requests got a refused or an unreadable answer; no request before ${until}`);
  notePause(state, laterInstant(state.until, until));
}

/** A rejected request pauses the runs after this one. Under a session only a safety stop does (AD-9). */
function noteFailurePause<Entry extends CuratedEntry>(state: RunState<Entry>, error: unknown): void {
  const isEntryRefused = error instanceof MalformedRequestError && state.ports.session?.entryFailures === undefined;
  // The gate's non-429 4xx is a rejected request too, and would be refused again on the next tick.
  const isRejected = isEntryRefused || error instanceof LeagueRequestRejectedError;
  const until = isRejected ? notBeforeAfterAbort(state.ports.clock.now()) : undefined;
  notePause(state, laterInstant(state.until, until));
}

/** Publishes step entries, marks and the failing entry. */
async function publishOnFailure<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  setup: ChunkSetup<Entry>,
  error: unknown,
): Promise<void> {
  const failing = failingEntry(error);
  await attempt(state, 'publishing the dataset and progress', () =>
    publish(
      state,
      setup.publication,
      failing === undefined ? state.stepEntries : [...state.stepEntries, failing],
    ),
  );
}

function failureRecordsOf<Entry extends CuratedEntry>(state: RunState<Entry>, error: unknown): SyncRunRecord[] {
  return failureRecords(error, state.current === undefined ? undefined : state.profile.keyOf(state.current.entry));
}

/** Writes what a throw leaves, then rethrows; a report or publish already tried is not retried. */
export async function failRun<Entry extends CuratedEntry>(state: RunState<Entry>, error: unknown): Promise<never> {
  if (state.isReportAttempted) {
    throw error;
  }
  // Only a run that is still to publish has a new pause: without an order nothing was priced.
  const setup = state.order === undefined || state.isPublishAttempted ? undefined : state.setup;
  if (setup !== undefined && !(error instanceof LeagueMismatchError)) {
    noteFailurePause(state, error);
  }
  if (!(await isLockHeld(state.ports.fs, state.mine))) {
    abandonRun(state);
    throw error;
  }
  if (error instanceof LeagueMismatchError) {
    // The premise is wrong: the report alone, with this chunk's lock record and mismatch (AD-12).
    await attempt(state, 'writing the report', () =>
      writeReport(state, [...state.records, ...failureRecordsOf(state, error)]),
    );
    await saveUnsavedPause(state);
    throw error;
  }
  if (setup !== undefined) {
    settleThrow(state, error);
    await publishOnFailure(state, setup, error);
  }
  await attempt(state, 'writing the report', () =>
    writeReport(state, newRecords(state, failureRecordsOf(state, error))),
  );
  await saveUnsavedPause(state);
  throw error;
}
