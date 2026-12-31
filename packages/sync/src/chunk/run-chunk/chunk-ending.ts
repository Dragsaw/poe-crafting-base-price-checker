import { isLockHeld } from '../lock.ts';
import type { ChunkOutcome, ChunkSetup, GateResult } from '../run-chunk.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { notBeforeAfter429 } from './not-before.ts';
import { notePause } from './pause-store.ts';
import { publish } from './publish-artifacts.ts';
import { abandonRun, newRecords, passNow, starvationNow } from './run-state.ts';
import type { RunState } from './run-state.ts';
import type { ChunkEnding } from './step-loop.ts';
import { writeReport } from './write-report.ts';

function dispossessedOutcome<Entry extends CuratedEntry>(state: RunState<Entry>): ChunkOutcome {
  abandonRun(state);
  return {
    kind: 'dispossessed',
    completed: state.completed,
    entries: state.stepEntries,
    records: state.records,
    ...starvationNow(state),
    ...passNow(state),
  };
}

/** A gate yield is a chunk yield with no entry attempted (AD-8, AD-12). */
export async function gateYieldOutcome<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  ready: ChunkSetup<Entry>,
  gated: Extract<GateResult, { kind: 'yield' }>,
): Promise<ChunkOutcome> {
  const { fs, clock } = state.ports;
  notePause(
    state,
    gated.retryAfterMs === undefined ? undefined : notBeforeAfter429(clock.now(), gated.retryAfterMs),
  );
  if (!(await isLockHeld(fs, state.mine))) {
    return dispossessedOutcome(state);
  }
  state.unsaved.isLeagueCheckDue = true;
  state.log('sync: the league check got no answer; the chunk yields with no entry attempted');
  await publish(state, ready.publication, []);
  await writeReport(state, newRecords(state), clock.now());
  return {
    kind: 'yielded',
    completed: state.completed,
    entries: state.stepEntries,
    records: state.records,
    ...passNow(state),
  };
}

/** A probe 429 settles nothing and ends the chunk as a 429 yield, even with no later request. */
function withLatchedPenalty<Entry extends CuratedEntry>(state: RunState<Entry>, ending: ChunkEnding): ChunkEnding {
  const latchedMs = state.ports.latchedRetryAfterMs?.();
  if (latchedMs === undefined) {
    notePause(state);
    return ending;
  }
  notePause(state, notBeforeAfter429(state.ports.clock.now(), latchedMs));
  return { kind: 'yielded' };
}

export async function finishChunk<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  ready: ChunkSetup<Entry>,
  loopEnding: ChunkEnding,
): Promise<ChunkOutcome> {
  const ending = withLatchedPenalty(state, loopEnding);
  const starvation = starvationNow(state);
  // Re-read immediately before committing: a run dispossessed at the staleness threshold writes
  // nothing, and the `finally` of `runChunk` then releases nothing, because the lock on disk is no
  // longer its own.
  if (!(await isLockHeld(state.ports.fs, state.mine))) {
    return dispossessedOutcome(state);
  }
  await publish(state, ready.publication, state.stepEntries);
  await writeReport(state, newRecords(state), state.ports.clock.now());
  return {
    ...ending,
    completed: state.completed,
    entries: state.stepEntries,
    records: state.records,
    ...starvation,
    ...passNow(state),
  };
}
