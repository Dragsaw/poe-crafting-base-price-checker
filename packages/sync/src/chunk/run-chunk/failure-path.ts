import type { DatasetEntry, SyncRunRecord } from '@poe/contracts';

import { LeagueMismatchError, LeagueRequestRejectedError } from '../../league/league-gate.ts';
import { MalformedRequestError, UnexpectedTradeResponseError } from '../../pricing/price-entry.ts';
import { isLockHeld } from '../lock.ts';
import type { ChunkSetup } from '../run-chunk.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { failureRecords } from './failure-records.ts';
import { failureNotBefore } from './not-before.ts';
import { publish } from './publish-artifacts.ts';
import { logLockTakenOver, newRecords } from './run-state.ts';
import type { RunState } from './run-state.ts';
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
  return error instanceof MalformedRequestError || error instanceof UnexpectedTradeResponseError
    ? error.entry
    : undefined;
}

/** Publishes step entries, marks and the failing entry; a rejected request records `notBefore`. */
async function publishOnFailure<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  setup: ChunkSetup<Entry>,
  error: unknown,
): Promise<void> {
  // The gate's non-429 4xx is a rejected request too, and would be refused again on the next tick.
  const isRejected = error instanceof MalformedRequestError || error instanceof LeagueRequestRejectedError;
  const failing = failingEntry(error);
  // A probe 429 latched before the throw still persists its penalty.
  const latchedMs = isRejected ? undefined : state.ports.latchedRetryAfterMs?.();
  await attempt(state, 'publishing the dataset and progress', () =>
    publish(
      state,
      setup.publication,
      failing === undefined ? state.stepEntries : [...state.stepEntries, failing],
      failureNotBefore(state.ports.clock.now(), isRejected, latchedMs),
    ),
  );
}

function failureRecordsOf<Entry extends CuratedEntry>(state: RunState<Entry>, error: unknown): SyncRunRecord[] {
  return failureRecords(error, state.current === undefined ? undefined : state.profile.keyOf(state.current));
}

/** Writes what a throw leaves, then rethrows; a report or publish already tried is not retried. */
export async function failRun<Entry extends CuratedEntry>(state: RunState<Entry>, error: unknown): Promise<never> {
  if (state.isReportAttempted) {
    throw error;
  }
  if (!(await isLockHeld(state.ports.fs, state.mine))) {
    logLockTakenOver(state);
    throw error;
  }
  if (error instanceof LeagueMismatchError) {
    // The premise is wrong: the report alone, with this chunk's lock record and mismatch (AD-12).
    await attempt(state, 'writing the report', () =>
      writeReport(state, [...state.records, ...failureRecordsOf(state, error)]),
    );
    throw error;
  }
  if (state.order !== undefined && state.setup !== undefined && !state.isPublishAttempted) {
    await publishOnFailure(state, state.setup, error);
  }
  await attempt(state, 'writing the report', () =>
    writeReport(state, newRecords(state, failureRecordsOf(state, error))),
  );
  throw error;
}
