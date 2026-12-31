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
import { dropSavedPause, hasLiveTime, laterInstant, pauseTimes, saveInPauseFile } from './pause-store.ts';
import type { PauseTimes } from './pause-store.ts';
import type { RunState } from './run-state.ts';

/** A pending `write` sets the field, `clear` removes it, none carries the latest known one. */
function nextHoldOff<Entry extends CuratedEntry>(state: RunState<Entry>): string | undefined {
  const action = state.ports.auth?.pendingHoldOff();
  if (action === 'clear') {
    return undefined;
  }
  return action === 'write' && state.holdOffUntil !== undefined
    ? state.holdOffUntil
    : laterInstant(
        laterInstant(state.progress?.authHoldOffUntil, state.pauseFile?.times.authHoldOffUntil),
        state.unsaved.times.authHoldOffUntil,
      );
}

function timesToSave<Entry extends CuratedEntry>(state: RunState<Entry>): PauseTimes {
  return pauseTimes(state.until, nextHoldOff(state));
}

/** Names the completions of this chunk only once the dataset holds them. */
function progressFileOf<Entry extends CuratedEntry>(state: RunState<Entry>, times: PauseTimes): SyncProgressFile {
  const before = state.order?.completed ?? state.progress?.completed ?? [];
  return {
    schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION,
    completed: [...new Set([...before, ...(state.isDatasetWritten ? state.rotationCompleted : [])])].toSorted(
      compareCanonicalKeys,
    ),
    ...times,
  };
}

async function writeProgress<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  progress: SyncProgressFile,
): Promise<void> {
  await writeArtifact(state.ports.fs, state.profile.paths.progress, SyncProgressFileSchema, progress);
}

/** `true` when the progress file took the pause. Never throws: the pause file is the fallback. */
async function isPauseInProgress<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  times: PauseTimes,
): Promise<boolean> {
  try {
    await writeProgress(state, progressFileOf(state, times));
    state.unsaved.times = {};
    return true;
  } catch (error) {
    state.log(`sync: saving the pause in ${state.profile.paths.progress} failed: ${String(error)}`);
    await saveInPauseFile(state, times);
    return false;
  }
}

/** After the last progress write of the run. */
async function settlePause<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  action: 'write' | 'clear' | undefined,
): Promise<void> {
  if (action !== undefined) {
    state.ports.auth?.holdOffApplied(action);
  }
  await dropSavedPause(state);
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

async function writeFinalProgress<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  times: PauseTimes,
): Promise<void> {
  try {
    await writeProgress(state, progressFileOf(state, times));
  } catch (error) {
    // The failed write can have damaged the file that held the times.
    if (state.pauseFile?.isCurrent !== true) {
      state.unsaved.times = times;
      await saveInPauseFile(state, times);
    }
    throw error;
  }
}

/** The pause, then the dataset, then the completions, so a cut can lose neither (AD-8). */
export async function publish<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  publication: ChunkPublication,
  published: readonly DatasetEntry[],
): Promise<void> {
  state.isPublishAttempted = true;
  const action = state.ports.auth?.pendingHoldOff();
  const times = timesToSave(state);
  const isPauseSet = state.until !== undefined || action === 'write';
  const early = JSON.stringify(progressFileOf(state, times));
  const isEarlySaved = isPauseSet && (await isPauseInProgress(state, times));
  try {
    await writeDataset(state, publication, published);
  } catch (error) {
    if (isEarlySaved || (isPauseSet && (await isPauseInProgress(state, times)))) {
      await settlePause(state, action);
    }
    throw error;
  }
  if (!isEarlySaved || JSON.stringify(progressFileOf(state, times)) !== early) {
    await writeFinalProgress(state, times);
  }
  await settlePause(state, action);
}

/** The last try of a failed run, for a pause that is only in memory. */
export async function saveUnsavedPause<Entry extends CuratedEntry>(state: RunState<Entry>): Promise<void> {
  if (!hasLiveTime(state.unsaved.times, state.ports.clock.now())) {
    return;
  }
  const action = state.ports.auth?.pendingHoldOff();
  const times = timesToSave(state);
  if (!state.isProgressReadable) {
    await saveInPauseFile(state, times);
  } else if (await isPauseInProgress(state, times)) {
    await settlePause(state, action);
  }
}
