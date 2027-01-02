import {
  compareCanonicalKeys,
  DatasetFileSchema,
  SYNC_PROGRESS_SCHEMA_VERSION,
  SyncProgressFileSchema,
} from '@poe/contracts';
import type { DatasetEntry, SyncProgressFile } from '@poe/contracts';

import { writeArtifact } from '../../write-artifact.ts';
import { buildDatasetFile } from '../publish-dataset.ts';
import type { ChunkPublication } from '../run-chunk.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { decidingHoldOff, hasLiveTime, isHoldOffSet, isPauseWritten, isStillMine, pauseTimes } from './pause-store.ts';
import type { PauseTimes } from './pause-store.ts';
import type { RunState } from './run-state.ts';

/** A pending `write` or `mark` sets the field, `clear` removes it, none carries the known one that decides. */
function nextHoldOff<Entry extends CuratedEntry>(state: RunState<Entry>): string | undefined {
  const action = state.ports.auth?.pendingHoldOff();
  if (action === 'clear') {
    return undefined;
  }
  return isHoldOffSet(action) && state.holdOffUntil !== undefined
    ? state.holdOffUntil
    : decidingHoldOff(state.progress?.authHoldOffUntil, state.unsaved.times.authHoldOffUntil, state.ports.clock.now());
}

function timesToSave<Entry extends CuratedEntry>(state: RunState<Entry>): PauseTimes {
  return pauseTimes(state.until, nextHoldOff(state));
}

/** Until the dataset is written, a new pass has not begun on disk and no completion counts. */
function completedNow<Entry extends CuratedEntry>(state: RunState<Entry>): readonly string[] {
  const completed = state.isDatasetWritten
    ? [...new Set([...(state.order?.completed ?? []), ...state.rotationCompleted, ...state.doneByFailure])].toSorted(compareCanonicalKeys)
    : (state.progress?.completed ?? []);
  return completed.filter((key) => !state.reopened.includes(key));
}

function progressFileOf<Entry extends CuratedEntry>(state: RunState<Entry>, times: PauseTimes): SyncProgressFile {
  return { schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION, completed: [...completedNow(state)], ...times };
}

/** After a progress write that carries both times. */
function settlePause<Entry extends CuratedEntry>(state: RunState<Entry>): void {
  const action = state.ports.auth?.pendingHoldOff();
  if (action !== undefined) {
    state.ports.auth?.holdOffApplied(action);
  }
  state.unsaved.times = {};
}

/** `true` when the progress file took the pause. After a fault it stays in memory. */
async function isPauseSaved<Entry extends CuratedEntry>(state: RunState<Entry>, times: PauseTimes): Promise<boolean> {
  const isWritten = await isPauseWritten(state, state.profile.paths.progress, progressFileOf(state, times));
  if (isWritten) {
    settlePause(state);
  }
  return isWritten;
}

async function writeDataset<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  publication: ChunkPublication,
  published: readonly DatasetEntry[],
): Promise<void> {
  await writeArtifact(
    state.ports.fs,
    state.profile.paths.dataset,
    DatasetFileSchema,
    buildDatasetFile(
      {
        tracked: state.entries,
        previous: state.dataset?.entries ?? [],
        // A step entry for the same key wins over an offline mark.
        stepEntries: [...state.marked, ...published],
        // An unconfirmed league never relabels the dataset: before the gate passed, the previous
        // label stands (AD-19).
        league: state.isGatePassed ? publication.league : (state.dataset?.league ?? publication.league),
        currencyRates: publication.currencyRates,
        now: state.ports.clock.now(),
      },
      state.profile,
    ),
  );
  state.isDatasetWritten = true;
}

/** The pause, then the dataset, then the completions, so a cut can lose neither (AD-8). */
export async function publish<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  publication: ChunkPublication,
  published: readonly DatasetEntry[],
): Promise<void> {
  state.isPublishAttempted = true;
  const times = timesToSave(state);
  const isPauseSet = state.until !== undefined || isHoldOffSet(state.ports.auth?.pendingHoldOff());
  const early = JSON.stringify(progressFileOf(state, times));
  const isEarlySaved = isPauseSet && (await isPauseSaved(state, times));
  try {
    await writeDataset(state, publication, published);
  } catch (error) {
    if (isPauseSet && !isEarlySaved) {
      await isPauseSaved(state, times);
    }
    throw error;
  }
  const progress = progressFileOf(state, times);
  if (isEarlySaved && JSON.stringify(progress) === early) {
    return;
  }
  await writeArtifact(state.ports.fs, state.profile.paths.progress, SyncProgressFileSchema, progress);
  settlePause(state);
}

/** The last try of a failed run, for a pause that is only in memory. */
export async function saveUnsavedPause<Entry extends CuratedEntry>(state: RunState<Entry>): Promise<void> {
  const isSaveDue = state.isProgressReadable && hasLiveTime(state.unsaved.times, state.ports.clock.now());
  if (isSaveDue && (await isStillMine(state))) {
    await isPauseSaved(state, timesToSave(state));
  }
}
