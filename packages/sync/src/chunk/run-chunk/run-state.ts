import type {
  DatasetEntry,
  DatasetFile,
  SyncLock,
  SyncProgressFile,
  SyncReportFile,
  SyncRunRecord,
} from '@poe/contracts';
import type { ChunkOrder } from '@poe/core';

import type { RequestsBySource } from '../../request-counter.ts';
import type { ChunkPorts, ChunkSetup, ChunkStarvation } from '../run-chunk.ts';
import type { CuratedEntry, SyncProfile } from '../sync-profile.ts';
import type { VisitRow } from './entry-failures.ts';
import type { UnsavedPause } from './pause-store.ts';

/** Both fields or neither (AD-27); set by the run-start checks. */
export interface CoverageFigures {
  coverage?: number;
  rankableClassCount?: number;
}

/** One entry that the step loop attempts. */
export interface Visit<Entry> {
  readonly entry: Entry;
  readonly row: VisitRow;
}

/** What the failure path reads as well as the normal one; stages and the loop mutate it. */
export interface RunState<Entry extends CuratedEntry> {
  readonly profile: SyncProfile<Entry>;
  readonly ports: ChunkPorts<Entry>;
  readonly log: (line: string) => void;
  readonly mine: SyncLock;
  readonly runStartedAt: string;
  readonly requestsAtStart: RequestsBySource;
  readonly records: readonly SyncRunRecord[];
  readonly progress: SyncProgressFile | undefined;
  /** `false` when the own progress file is there but refused: it is not replaced. */
  readonly isProgressReadable: boolean;
  readonly unsaved: UnsavedPause;
  readonly previousReport: SyncReportFile | undefined;
  dataset: DatasetFile | undefined;
  setup: ChunkSetup<Entry> | undefined;
  order: ChunkOrder<Entry> | undefined;
  entries: readonly Entry[];
  coverageFigures: CoverageFigures;
  /** Tests if the site answers; it goes before the order and need not be in it (AD-9). */
  control: Entry | undefined;
  current: Visit<Entry> | undefined;
  /** The visit whose yield is a failure of its entry. */
  unanswered: Visit<Entry> | undefined;
  attempted: number;
  isPublishAttempted: boolean;
  isDatasetWritten: boolean;
  /** The `notBefore` of this chunk, from the moment it is known. */
  until: string | undefined;
  /** The one instant that each write of a pending hold-off uses. */
  holdOffUntil: string | undefined;
  /** Set once the league gate passed (or there is none): only then is the league confirmed. */
  isGatePassed: boolean;
  isReportAttempted: boolean;
  readonly completed: string[];
  readonly stepEntries: DatasetEntry[];
  /** The run-start check's offline marks (AD-9). They publish beneath the step entries. */
  marked: readonly DatasetEntry[];
  /** The run-start records: `currency-rate-fallback`, `unresolvable`, then `weights-absent` or `uncatalogued-weights-id`. */
  readonly checkRecords: SyncRunRecord[];
  readonly stepRecords: SyncRunRecord[];
  /** Only rotation completions enter the pass: row 1 is exempt (AD-7). */
  readonly rotationCompleted: string[];
  /** Done for the pass by a failure (AD-9), so no figure counts them as completed. */
  readonly doneByFailure: string[];
  /** Open again after a failed control, also when an earlier chunk completed them. */
  reopened: readonly string[];
  pinnedVisited: number;
  discoveredAllowance: number | undefined;
  isTruncated: boolean;
}

/** What `runChunk` knows once it holds the lock, before any load. */
export type RunContext<Entry extends CuratedEntry> = Pick<
  RunState<Entry>,
  'profile' | 'ports' | 'log' | 'mine' | 'requestsAtStart' | 'records' | 'unsaved'
>;

export type RunStateInput<Entry extends CuratedEntry> = RunContext<Entry> &
  Pick<RunState<Entry>, 'progress' | 'isProgressReadable' | 'previousReport'>;

/** A failure before the weights read is no re-read: the previous report's coverage pair stays. */
export function carriedCoverage(previous: SyncReportFile | undefined): CoverageFigures {
  return previous?.figures.coverage === undefined || previous.figures.rankableClassCount === undefined
    ? {}
    : { coverage: previous.figures.coverage, rankableClassCount: previous.figures.rankableClassCount };
}

/** The lock was taken over: the run writes nothing more, and its unsaved pause goes with it. */
export function abandonRun<Entry extends CuratedEntry>(state: RunState<Entry>): void {
  state.unsaved.times = {};
  state.log('sync: the lock was taken over during this chunk; writing nothing');
}

export function createRunState<Entry extends CuratedEntry>(input: RunStateInput<Entry>): RunState<Entry> {
  return {
    ...input,
    runStartedAt: input.mine.startedAt,
    dataset: undefined,
    setup: undefined,
    order: undefined,
    entries: [],
    coverageFigures: carriedCoverage(input.previousReport),
    control: undefined,
    current: undefined,
    unanswered: undefined,
    attempted: 0,
    isPublishAttempted: false,
    isDatasetWritten: false,
    until: undefined,
    holdOffUntil: undefined,
    isGatePassed: false,
    isReportAttempted: false,
    completed: [],
    stepEntries: [],
    marked: [],
    checkRecords: [],
    stepRecords: [],
    rotationCompleted: [],
    doneByFailure: [],
    reopened: [],
    pinnedVisited: 0,
    discoveredAllowance: undefined,
    isTruncated: false,
  };
}

/** Where the request figure counts from: this chunk's start, or the session pass's start. */
export function countFrom<Entry extends CuratedEntry>(state: RunState<Entry>): RequestsBySource {
  const { order, ports, requestsAtStart } = state;
  return order !== undefined && !order.newPass && ports.session?.requestsSince !== undefined
    ? ports.session.requestsSince
    : requestsAtStart;
}

/** The session fields of an outcome reached once the order exists; a batch outcome carries none. */
export function passNow<Entry extends CuratedEntry>(
  state: RunState<Entry>,
): { readonly newPass?: boolean; readonly confirmedLeague?: string } {
  const { order, setup, isGatePassed } = state;
  return state.ports.session === undefined
    ? {}
    : {
        ...(order !== undefined && { newPass: order.newPass }),
        ...(isGatePassed && setup !== undefined && { confirmedLeague: setup.publication.league }),
      };
}

export function starvationNow<Entry extends CuratedEntry>(
  state: RunState<Entry>,
): { readonly pinnedStarvation?: ChunkStarvation } {
  return state.isTruncated
    ? {
        pinnedStarvation: {
          discoveredAllowance: state.discoveredAllowance ?? 0,
          pinnedCount: state.entries.filter((entry) => entry.status === 'pinned').length,
          pinnedRefreshed: state.pinnedVisited,
          activeRefreshed: state.rotationCompleted.length,
        },
      }
    : {};
}

/** This chunk's records: lock, run-start check, steps, starvation, then any failure. */
export function newRecords<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  failure: readonly SyncRunRecord[] = [],
): SyncRunRecord[] {
  const { pinnedStarvation } = starvationNow(state);
  return [
    ...state.records,
    ...state.checkRecords,
    ...state.stepRecords,
    // Truncation happens only in the rotation, which runs only after `load`.
    ...(pinnedStarvation === undefined || state.setup === undefined
      ? []
      : [state.setup.starvationRecord(pinnedStarvation)]),
    ...failure,
  ];
}
