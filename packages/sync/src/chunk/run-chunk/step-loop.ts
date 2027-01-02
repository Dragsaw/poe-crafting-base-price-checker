import { pinnedToKeep } from '@poe/core';
import type { ChunkOrder } from '@poe/core';

import type { ChunkBound, ChunkSetup, StepResult } from '../run-chunk.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { countsAfterAnswer } from './entry-failures.ts';
import { notBeforeAfter429 } from './not-before.ts';
import { notePause } from './pause-store.ts';
import type { RunState, Visit } from './run-state.ts';

type CompletedStep = Extract<StepResult, { kind: 'completed' }>;
type YieldedStep = Extract<StepResult, { kind: 'yielded' }>;

/** How the step loop ended. */
export type ChunkEnding =
  | { readonly kind: 'completed' }
  | { readonly kind: 'yielded'; readonly sessionExpired?: true }
  | { readonly kind: 'bounded'; readonly bound: ChunkBound };

/** Where the loop stands in row 1 (cut by `pinnedToKeep`) and in the rotation. */
interface Cursor {
  pinnedLimit: number;
  rotationVisited: number;
}

function boundOf(step: CompletedStep): ChunkBound | undefined {
  if (step.searchRemaining !== undefined && step.searchRemaining < 1) {
    return 'search';
  }
  return step.fetchRemaining !== undefined && step.fetchRemaining < 1 ? 'fetch' : undefined;
}

function nextEntry<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  plan: ChunkOrder<Entry>,
  cursor: Cursor,
): Visit<Entry> | undefined {
  if (state.control !== undefined && state.attempted === 0) {
    return { entry: state.control, row: 'control' };
  }
  const isInPinned = state.pinnedVisited < cursor.pinnedLimit;
  const entry = isInPinned ? plan.pinned[state.pinnedVisited] : plan.rotation[cursor.rotationVisited];
  return entry === undefined ? undefined : { entry, row: isInPinned ? 'pinned' : 'rotation' };
}

function recordStep<Entry extends CuratedEntry>(state: RunState<Entry>, result: StepResult): void {
  if (result.entry !== undefined) {
    state.stepEntries.push(result.entry);
  }
  if (result.kind === 'completed' && result.records !== undefined) {
    state.stepRecords.push(...result.records);
  }
}

/** A step for an `unresolvable` base type sends no request, so it shows nothing about the site. */
function noteAnswer<Entry extends CuratedEntry>(state: RunState<Entry>, { entry, row }: Visit<Entry>, result: CompletedStep): void {
  const memory = state.ports.session?.entryFailures;
  if (memory !== undefined && result.entry?.price.state !== 'unresolvable') {
    memory.counts = countsAfterAnswer(memory.counts, state.profile.keyOf(entry), row);
  }
}

/** A yield with a pause is about the host. AD-30's failed login tells the session too. */
function yieldedEnding<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  visit: Visit<Entry>,
  result: YieldedStep,
): ChunkEnding {
  if (result.retryAfterMs === undefined && result.sessionExpired !== true) {
    state.unanswered = visit;
  }
  if (result.retryAfterMs !== undefined) {
    notePause(state, notBeforeAfter429(state.ports.clock.now(), result.retryAfterMs));
  }
  return result.sessionExpired === true ? { kind: 'yielded', sessionExpired: true } : { kind: 'yielded' };
}

function notePinnedStep<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  plan: ChunkOrder<Entry>,
  cursor: Cursor,
  result: CompletedStep,
): void {
  state.pinnedVisited += 1;
  const remaining = result.searchRemaining;
  if (remaining === undefined) {
    return;
  }
  // Every step so far spent one search, the reporting one included.
  state.discoveredAllowance ??= remaining + state.completed.length;
  const left = cursor.pinnedLimit - state.pinnedVisited;
  const isRotationWaiting = plan.rotation.length > 0;
  // R < P + 1 with rows 2–3 waiting is starvation, even when nothing is left to cut.
  if (isRotationWaiting && remaining < left + 1) {
    state.isTruncated = true;
  }
  cursor.pinnedLimit = state.pinnedVisited + (isRotationWaiting ? pinnedToKeep(left, remaining) : left);
}

/** A control is a completion of the pass, and no step of the order. */
function noteRotationStep<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  cursor: Cursor,
  row: 'rotation' | 'control',
  key: string,
): void {
  cursor.rotationVisited += row === 'rotation' ? 1 : 0;
  state.rotationCompleted.push(key);
}

function boundAfter<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  plan: ChunkOrder<Entry>,
  cursor: Cursor,
  result: CompletedStep,
): ChunkBound | undefined {
  const hasNext = state.pinnedVisited < cursor.pinnedLimit || cursor.rotationVisited < plan.rotation.length;
  const bound = boundOf(result);
  if (bound !== undefined && hasNext) {
    return bound;
  }
  const { maxEntries } = state.ports.session ?? {};
  return hasNext && maxEntries !== undefined && state.attempted >= maxEntries ? 'entries' : undefined;
}

async function visitEntries<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  ready: ChunkSetup<Entry>,
  plan: ChunkOrder<Entry>,
  unreadable: string[],
): Promise<ChunkEnding> {
  const cursor: Cursor = { pinnedLimit: plan.pinned.length, rotationVisited: 0 };
  for (;;) {
    const next = nextEntry(state, plan, cursor);
    if (next === undefined) {
      return { kind: 'completed' };
    }
    const key = state.profile.keyOf(next.entry);
    state.current = next;
    state.attempted += 1;
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose: one step per entry in plan order, each step's pacing and bounds depend on the last
    const result = await ready.step(next.entry);
    state.current = undefined;
    recordStep(state, result);
    if (result.kind === 'yielded') {
      return yieldedEnding(state, next, result);
    }
    noteAnswer(state, next, result);
    state.completed.push(key);
    if (result.hasNoReadableListing === true) {
      unreadable.push(key);
    }
    if (next.row === 'pinned') {
      notePinnedStep(state, plan, cursor, result);
    } else {
      noteRotationStep(state, cursor, next.row, key);
    }
    const bound = boundAfter(state, plan, cursor, result);
    if (bound !== undefined) {
      return { kind: 'bounded', bound };
    }
  }
}

/** A control can also be due: it is visited once, as the control. */
function withoutControl<Entry extends CuratedEntry>(plan: ChunkOrder<Entry>, control: Entry | undefined): ChunkOrder<Entry> {
  return control === undefined ? plan : { ...plan, rotation: plan.rotation.filter((entry) => entry !== control) };
}

export async function runSteps<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  ready: ChunkSetup<Entry>,
  plan: ChunkOrder<Entry>,
): Promise<ChunkEnding> {
  const unreadable: string[] = [];
  if (state.control !== undefined) {
    const failed = state.ports.session?.entryFailures?.counts.series.size ?? 0;
    state.log(`sync: ${String(failed)} entries failed in a row; checking the trade site with ${state.profile.keyOf(state.control)}`);
  }
  try {
    return await visitEntries(state, ready, withoutControl(plan, state.control), unreadable);
  } finally {
    // Old prices stay in this case (AD-9), so only the log shows that the trade site changed its answer.
    if (unreadable.length > 0) {
      state.log(`sync: the fetch was answered with no readable listing (${String(unreadable.length)}): ${unreadable.join(', ')}`);
    }
  }
}
