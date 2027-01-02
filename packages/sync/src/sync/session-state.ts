import { UNRESOLVABLE_RETRY_MS } from '@poe/core';

import { STALE_LOCK_AFTER_MS } from '../chunk/lock.ts';
import type { ChunkOutcome } from '../chunk/run-chunk.ts';
import { CRAFTING_BASES_PROFILE } from '../chunk/sync-profile.ts';
import type { ProfileFiles } from '../chunk/sync-profile.ts';
import { LeagueMismatchError } from '../league/league-gate.ts';
import { DataFileError } from '../load-data-file.ts';
import { PinnedCapExceededError } from '../pinned-cap.ts';
import { isUnusableAnswer } from '../pricing/price-entry.ts';
import type { RequestsBySource } from '../request-counter.ts';
import { COLD_EVEN_INTERVAL_MS } from '../trade/ledger.ts';
import { inputPathsOf } from './session-inputs.ts';

/** What one iteration's chunk ended with. */
export type ChunkResult =
  | { readonly kind: 'outcome'; readonly outcome: ChunkOutcome }
  /** `newPass` is set once the order of the chunk existed. */
  | { readonly kind: 'error'; readonly error: unknown; readonly newPass?: boolean };

export interface SessionState {
  /** The league the last chunk confirmed; absent until one does, and after a throw or yield. */
  readonly confirmedLeague?: string;
  /** The input signature at the chunk that last confirmed the league. */
  readonly confirmedSignature?: string;
  /** The request counter's snapshot at the start of the current pass. */
  readonly passStart?: RequestsBySource;
  /** `true` after a `completed` chunk: the next chunk starts a new pass. */
  readonly passEnded: boolean;
  /** Consecutive backoff waits (AD-7); `0` after an attempt that ends without one. */
  readonly backoffCount: number;
}

export const INITIAL_SESSION_STATE: SessionState = { passEnded: false, backoffCount: 0 };

/** What the session knew around one chunk. */
export interface ChunkContext {
  /** The instant the chunk ended. */
  readonly now: string;
  /** The `notBefore` in the profile's progress file after the chunk, where it is still in the future. */
  readonly notBefore?: string;
  /** The tightest even interval of the lanes the entry spent on (`sessionEvenIntervalMs`). */
  readonly evenIntervalMs: number;
  /** Whose refusals count, for the wait and the backoff alike. Defaults to the crafting bases. */
  readonly profile?: ProfileFiles;
}

export type SessionWait =
  | { readonly kind: 'none' }
  /** Until an instant. */
  | { readonly kind: 'until'; readonly until: string; readonly reason: string }
  /** Until an input file changes; with `until`, at most until then. */
  | { readonly kind: 'input-change'; readonly reason: string; readonly until?: string }
  /** Until the lock file is absent or stale. */
  | { readonly kind: 'lock'; readonly reason: string };

const NO_WAIT: SessionWait = { kind: 'none' };

/** A throw only an input-file edit clears; a refused file of the profile's own output is no input: backoff. */
export function isRefusal(error: unknown, profile: ProfileFiles = CRAFTING_BASES_PROFILE): boolean {
  return (
    (error instanceof DataFileError && inputPathsOf(profile).includes(error.path)) ||
    error instanceof PinnedCapExceededError ||
    error instanceof LeagueMismatchError ||
    profile.refusals.some((Refusal) => error instanceof Refusal)
  );
}

/** No `notBefore`, and a yield or a throw that is no refusal (AD-7). */
function isBackoff(result: ChunkResult, context: ChunkContext): boolean {
  if (context.notBefore !== undefined) {
    return false;
  }
  return result.kind === 'outcome'
    ? result.outcome.kind === 'yielded'
    : !isUnusableAnswer(result.error) && !isRefusal(result.error, context.profile);
}

/** AD-30's lost login resets pacing in place, so only the outcome tells it apart. */
export function isSessionExpired(result: ChunkResult): boolean {
  return result.kind === 'outcome' && result.outcome.kind === 'yielded' && result.outcome.sessionExpired === true;
}

/** `1` after a lost login, else one more than the last. */
function backoffCountFor(state: SessionState, result: ChunkResult): number {
  return isSessionExpired(result) ? 1 : state.backoffCount + 1;
}

/** The even interval doubled per consecutive backoff: 36 s at least, because headers can ask for no wait, and 6 h at most. */
export function backoffMs(evenInterval: number, count: number): number {
  const doubled = evenInterval * 2 ** Math.max(0, count - 1);
  return Math.min(Math.max(doubled, COLD_EVEN_INTERVAL_MS), STALE_LOCK_AFTER_MS);
}

export function plus(now: string, ms: number): string {
  return new Date(Date.parse(now) + ms).toISOString();
}

/** The wait after one chunk (the session's I/O matrix); pure. */
export function nextWait(result: ChunkResult, state: SessionState, context: ChunkContext): SessionWait {
  const { now } = context;
  const backoffUntil = (): string =>
    plus(now, backoffMs(context.evenIntervalMs, backoffCountFor(state, result)));

  if (result.kind === 'error') {
    return waitAfterError(result.error, context, backoffUntil);
  }

  const { outcome } = result;
  switch (outcome.kind) {
    case 'busy': {
      return { kind: 'lock', reason: 'another run holds the lock' };
    }
    case 'dispossessed': {
      return { kind: 'lock', reason: 'the lock was taken over' };
    }
    case 'deferred': {
      return { kind: 'until', until: outcome.notBefore, reason: 'a trade penalty' };
    }
    case 'yielded': {
      return waitAfterYield(outcome, context, backoffUntil);
    }
    case 'completed': {
      return waitAfterCompleted(outcome, now);
    }
    case 'bounded': {
      return NO_WAIT;
    }
  }
}

function waitAfterError(error: unknown, context: ChunkContext, backoffUntil: () => string): SessionWait {
  const { notBefore } = context;
  if (notBefore !== undefined) {
    // A safety stop, or the gate's 4xx. The runbook greps for this reason.
    return { kind: 'until', until: notBefore, reason: 'a rejected request' };
  }
  if (isUnusableAnswer(error)) {
    const until = plus(context.now, backoffMs(context.evenIntervalMs, 1));
    return { kind: 'until', until, reason: 'one entry failed' };
  }
  return isRefusal(error, context.profile)
    ? { kind: 'input-change', reason: 'a refused input or a league mismatch' }
    : { kind: 'input-change', reason: 'an unexpected failure', until: backoffUntil() };
}

function waitAfterYield(
  outcome: Extract<ChunkOutcome, { kind: 'yielded' }>,
  context: ChunkContext,
  backoffUntil: () => string,
): SessionWait {
  if (outcome.sessionExpired === true) {
    // The backoff serves a pause that could not be saved.
    return { kind: 'until', until: context.notBefore ?? backoffUntil(), reason: 'a failed login' };
  }
  return context.notBefore === undefined ? { kind: 'until', until: backoffUntil(), reason: 'no answer' } : { kind: 'until', until: context.notBefore, reason: 'a 429' };
}

function waitAfterCompleted(outcome: Extract<ChunkOutcome, { kind: 'completed' }>, now: string): SessionWait {
  if (outcome.completed.length === 0 && outcome.entries.length === 0) {
    return {
      kind: 'input-change',
      reason: 'nothing due',
      until: plus(now, UNRESOLVABLE_RETRY_MS),
    };
  }
  return NO_WAIT;
}

/** The state with no confirmed league: the next chunk runs the gate. */
function withoutLeague(state: SessionState): SessionState {
  return {
    passEnded: state.passEnded,
    backoffCount: state.backoffCount,
    ...(state.passStart !== undefined && { passStart: state.passStart }),
  };
}

/** An ending before the order changes nothing about the pass. */
function passStartAfter(
  { passStart }: SessionState,
  newPass: boolean | undefined,
  before: RequestsBySource,
): RequestsBySource | undefined {
  return newPass === true || (newPass === false && passStart === undefined) ? before : passStart;
}

/** The state after one chunk; `signature` and `before` are the iteration's, read pre-chunk. */
export function nextState(
  state: SessionState,
  result: ChunkResult,
  context: ChunkContext,
  iteration: { readonly signature: string; readonly before: RequestsBySource },
): SessionState {
  const backoffCount = isBackoff(result, context)
    ? backoffCountFor(state, result)
    : 0;

  if (result.kind === 'error') {
    // Only a league mismatch unconfirms the league; a transient fault keeps it,
    // so the retry does not spend an extra gate request.
    const passStart = passStartAfter(state, result.newPass, iteration.before);
    return {
      ...(result.error instanceof LeagueMismatchError ? withoutLeague(state) : state),
      backoffCount,
      ...(passStart !== undefined && { passStart }),
    };
  }

  const { outcome } = result;
  if (outcome.newPass === undefined) {
    // Busy, deferred, or a throw-free ending before the order: nothing about the pass changed.
    return { ...state, backoffCount };
  }
  const passStart = passStartAfter(state, outcome.newPass, iteration.before) ?? iteration.before;
  const isPassEnded = outcome.kind === 'completed';
  if (outcome.confirmedLeague === undefined) {
    return { ...withoutLeague(state), passStart, passEnded: isPassEnded, backoffCount };
  }
  return {
    confirmedLeague: outcome.confirmedLeague,
    confirmedSignature: iteration.signature,
    passStart,
    passEnded: isPassEnded,
    backoffCount,
  };
}

/** The gate is due when no league is confirmed, a new pass starts, or an input changed since. */
export function isGateDue(state: SessionState, signature: string, isCheckUnpassed: boolean): boolean {
  return (
    isCheckUnpassed || state.confirmedLeague === undefined || state.passEnded || signature !== state.confirmedSignature
  );
}
