import {
  compareCanonicalKeys,
  DatasetFileSchema,
  SYNC_PROGRESS_SCHEMA_VERSION,
  SyncProgressFileSchema,
} from '@poe/contracts';
import type { DatasetEntry, SyncProgressFile } from '@poe/contracts';

import { AUTH_HOLD_OFF_MS } from '../../trade/auth-settle.ts';
import type { HoldOffAction } from '../../trade/session-auth.ts';
import { writeArtifact } from '../../write-artifact.ts';
import { buildDatasetFile } from '../publish-dataset.ts';
import type { ChunkPublication } from '../run-chunk.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import type { RunState } from './run-state.ts';

/** `write` and `mark` set the field from this write's `now`, `clear` removes it, none keeps the old. */
function nextHoldOff<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  holdOff: HoldOffAction | undefined,
): string | undefined {
  if (holdOff === 'write') {
    return new Date(Date.parse(state.ports.clock.now()) + AUTH_HOLD_OFF_MS).toISOString();
  }
  if (holdOff === 'mark') {
    return state.ports.clock.now();
  }
  return holdOff === 'clear' ? undefined : state.progress?.authHoldOffUntil;
}

function progressFileOf<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  until: string | undefined,
  authHoldOffUntil: string | undefined,
): SyncProgressFile {
  return {
    schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION,
    completed: [...new Set([...(state.order?.completed ?? []), ...state.rotationCompleted])].toSorted(
      compareCanonicalKeys,
    ),
    ...(until !== undefined && { notBefore: until }),
    ...(authHoldOffUntil !== undefined && { authHoldOffUntil }),
  };
}

/** Dataset first, so progress never records an unpublished completion; `until` is `notBefore`. */
export async function publish<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  publication: ChunkPublication,
  published: readonly DatasetEntry[],
  until: string | undefined,
): Promise<void> {
  const { fs, clock, auth } = state.ports;
  const { paths } = state.profile;
  state.isPublishAttempted = true;
  await writeArtifact(
    fs,
    paths.dataset,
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
        now: clock.now(),
      },
      state.profile,
    ),
  );
  const holdOff = auth?.pendingHoldOff();
  await writeArtifact(
    fs,
    paths.progress,
    SyncProgressFileSchema,
    progressFileOf(state, until, nextHoldOff(state, holdOff)),
  );
  if (holdOff !== undefined) {
    auth?.holdOffApplied(holdOff);
  }
}
