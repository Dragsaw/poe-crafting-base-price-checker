import { pinnedToKeep } from '@poe/core';
import type { ChunkOrder } from '@poe/core';

import type { ChunkBound, ChunkSetup, StepResult } from '../run-chunk.ts';
import type { CuratedEntry } from '../sync-profile.ts';
import { notBeforeAfter429 } from './not-before.ts';
import { notePause } from './pause-store.ts';
import type { RunState } from './run-state.ts';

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
): { readonly entry: Entry; readonly isInPinned: boolean } | undefined {
  const isInPinned = state.pinnedVisited < cursor.pinnedLimit;
  const entry = isInPinned ? plan.pinned[state.pinnedVisited] : plan.rotation[cursor.rotationVisited];
  return entry === undefined ? undefined : { entry, isInPinned };
}

function recordStep<Entry extends CuratedEntry>(state: RunState<Entry>, result: StepResult): void {
  if (result.entry !== undefined) {
    state.stepEntries.push(result.entry);
  }
  if (result.kind === 'completed' && result.records !== undefined) {
    state.stepRecords.push(...result.records);
  }
}

/** A downgrade writes no `notBefore` and tells the session. */
function yieldedEnding<Entry extends CuratedEntry>(state: RunState<Entry>, result: YieldedStep): ChunkEnding {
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
    state.current = next.entry;
    state.attempted += 1;
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose: one step per entry in plan order, each step's pacing and bounds depend on the last
    const result = await ready.step(next.entry);
    state.current = undefined;
    recordStep(state, result);
    if (result.kind === 'yielded') {
      return yieldedEnding(state, result);
    }
    const key = state.profile.keyOf(next.entry);
    state.completed.push(key);
    if (result.hasNoReadableListing === true) {
      unreadable.push(key);
    }
    if (next.isInPinned) {
      notePinnedStep(state, plan, cursor, result);
    } else {
      cursor.rotationVisited += 1;
      state.rotationCompleted.push(key);
    }
    const bound = boundAfter(state, plan, cursor, result);
    if (bound !== undefined) {
      return { kind: 'bounded', bound };
    }
  }
}

export async function runSteps<Entry extends CuratedEntry>(
  state: RunState<Entry>,
  ready: ChunkSetup<Entry>,
  plan: ChunkOrder<Entry>,
): Promise<ChunkEnding> {
  const unreadable: string[] = [];
  try {
    return await visitEntries(state, ready, plan, unreadable);
  } finally {
    // Old prices stay in this case (AD-9), so only the log shows that the trade site changed its answer.
    if (unreadable.length > 0) {
      state.log(`sync: the fetch was answered with no readable listing (${String(unreadable.length)}): ${unreadable.join(', ')}`);
    }
  }
}
