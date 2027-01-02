// The process auth holder, sole owner of the cookie value (AD-30).
// The value never leaves it: `redact` scrubs errors in place, so classifiers still work.
// The holder outlives a chunk's governor, so it keeps the state, live policy and pending hold-off.

import { Buffer } from 'node:buffer';
import { inspect } from 'node:util';

import { AUTH_HOLD_OFF_MS, isChallengeRecord, isRecent } from './auth-settle.ts';
import type { HoldOffAction, SessionAuthReason, SettleListener } from './auth-settle.ts';

export const SESSION_COOKIE_ENV_VAR = 'POESESSID';

/** The action each settle records; a reason absent here records none. */
const HOLD_OFF_ACTIONS: Partial<Record<SessionAuthReason | 'authenticated', HoldOffAction>> = {
  authenticated: 'clear',
  'not-elevated': 'write',
  'probe-rejected': 'write',
  expired: 'write',
};

export type SessionAuthState =
  | { readonly kind: 'unsettled' }
  | { readonly kind: 'authenticated' }
  | { readonly kind: 'unauthenticated'; readonly reason: SessionAuthReason };

// RFC 6265 §4.1.1 cookie-octet: printable US-ASCII except DQUOTE, comma, semicolon, backslash.
const COOKIE_OCTETS = String.raw`[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]*`;
const COOKIE_VALUE = new RegExp(`^(?:${COOKIE_OCTETS}|"${COOKIE_OCTETS}")$`);

export function isCookieValue(value: string): boolean {
  return COOKIE_VALUE.test(value);
}

const REDACTED = '[redacted]';
const WITHHELD = '[withheld]';

/** So many letters and digits of a form in a row count as a piece of the cookie. */
const FRAGMENT_LENGTH = 8;

/** In flat text, the cookie's name before anything but a redacted value, also after `%3D` or `%253D`. */
const NAMED_REMNANT = /poesessid(?!(?:(?:25)*3d)?redacted)/;

/** A server can wrap, split or change the case of what it echoes, also with a literal `\n`. */
function flatten(text: string): string {
  return text.toLowerCase().replaceAll(/\\[nrt]|[^a-z0-9]/g, '');
}

/** The request header the cookie rides in, lower-case as `HttpPort` compares it. */
const COOKIE_HEADER = 'cookie';

export interface SessionAuthOptions {
  /** Receives each console line once, at the moment the holder settles. */
  readonly onSettle?: SettleListener;
}

/** Raw, URL-encoded and base64 at three alignments, longest first so no form is half-replaced. */
function formsOf(value: string): string[] {
  const bytes = Buffer.from(value, 'utf8');
  const forms = new Set<string>([value, encodeURIComponent(value), bytes.toString('base64')]);
  for (const encoding of ['base64', 'base64url'] as const) {
    forms.add(bytes.toString(encoding).replace(/={1,2}$/, ''));
    for (let offset = 0; offset < 3; offset += 1) {
      const shifted = Buffer.concat([Buffer.alloc(offset), bytes]);
      // Only whole 3-byte groups are stable whatever follows the value, and
      // the first group of a shifted encoding carries the padding bytes.
      const wholeGroups = Math.floor(shifted.length / 3);
      const core = shifted
        .subarray(0, wholeGroups * 3)
        .toString(encoding)
        .slice(offset === 0 ? 0 : 4);
      if (core.length >= 4) {
        forms.add(core);
      }
    }
  }
  return [...forms].filter((form) => form !== '').toSorted((a, b) => b.length - a.length);
}

/** Also the forms of a DQUOTE-wrapped value's inner octets: an HTTP stack may quote either. */
function redactableForms(value: string): string[] {
  const isQuoted = value.length >= 2 && value.startsWith('"') && value.endsWith('"');
  const forms = new Set(formsOf(value));
  if (isQuoted && value.length > 2) {
    const inner = formsOf(value.slice(1, -1));
    for (const form of inner) {
      forms.add(form);
    }
  }
  return [...forms].toSorted((a, b) => b.length - a.length);
}

function fragmentsOf(forms: readonly string[]): ReadonlySet<string> {
  const fragments = new Set<string>();
  for (const form of forms) {
    const flat = flatten(form);
    for (let start = 0; start + FRAGMENT_LENGTH <= flat.length; start += 1) {
      fragments.add(flat.slice(start, start + FRAGMENT_LENGTH));
    }
  }
  return fragments;
}

function hasRemnant(text: string, fragments: ReadonlySet<string>): boolean {
  const flat = flatten(text);
  if (NAMED_REMNANT.test(flat)) {
    return true;
  }
  for (let start = 0; start + FRAGMENT_LENGTH <= flat.length; start += 1) {
    if (fragments.has(flat.slice(start, start + FRAGMENT_LENGTH))) {
      return true;
    }
  }
  return false;
}

function scrub(text: string, forms: readonly string[]): string {
  let result = text;
  for (const form of forms) {
    result = result.split(form).join(REDACTED);
  }
  return result;
}

export class SessionAuth {
  /** The kept value; `undefined` when none is kept. Never read outside this class. */
  readonly #value: string | undefined;
  /** The value and its encoded forms, longest first; empty when no value is kept. */
  readonly #forms: readonly string[];
  readonly #fragments: ReadonlySet<string>;
  /** `settle` leaves `unsettled`, `expire` leaves `authenticated`, and a first challenge goes back to `unsettled`. */
  #state: SessionAuthState;
  readonly #onSettle: SettleListener | undefined;
  /** The settling answer's `policy(X-Rate-Limit-Policy)`, kept for the whole process. */
  #livePolicy: string | undefined;
  /** The last forgiven challenge, here or in an earlier process. A live login does not end it (AD-30). */
  #challengedAtMs: number | undefined;
  /** The hold-off action no progress write has applied yet. */
  #pendingHoldOff: HoldOffAction | undefined;

  /** Built by `createSessionAuth`; a valid value is the only one kept. */
  constructor(
    value: string | undefined,
    state: SessionAuthState,
    onSettle?: SettleListener,
  ) {
    this.#value = value;
    this.#forms = value === undefined ? [] : redactableForms(value);
    this.#fragments = fragmentsOf(this.#forms);
    this.#state = state;
    this.#onSettle = onSettle;
  }

  #moveTo(
    state: SessionAuthState,
    outcome: SessionAuthReason | 'authenticated',
    evidence: string | undefined,
  ): void {
    this.#state = state;
    const isLive = outcome === 'authenticated';
    const action = HOLD_OFF_ACTIONS[outcome];
    if (action !== undefined && (!isLive || this.#challengedAtMs === undefined)) {
      this.#pendingHoldOff = action;
    }
    const scrubbed = evidence === undefined ? undefined : scrub(evidence, this.#forms);
    this.#onSettle?.(lineOf(state, scrubbed), { outcome, evidence: scrubbed });
  }

  get state(): SessionAuthState {
    return this.#state;
  }

  /** The holder is unsettled and keeps a value: the next search carries it. */
  get canProbe(): boolean {
    return this.#state.kind === 'unsettled' && this.#value !== undefined;
  }

  /** The settling search was live: the governor attaches the cookie to pricing requests. */
  get isAuthenticated(): boolean {
    return this.#state.kind === 'authenticated' && this.#value !== undefined;
  }

  /** A new record: `headers` plus the cookie, or an unchanged copy when no value is kept. */
  withCookie(headers: Readonly<Record<string, string>>): Record<string, string> {
    return this.#value === undefined ? { ...headers } : { ...headers, [COOKIE_HEADER]: `${SESSION_COOKIE_ENV_VAR}=${this.#value}` };
  }

  /** Only a later cookie answer under this policy is held to the rule-count test. */
  get livePolicy(): string | undefined {
    return this.#livePolicy;
  }

  rememberLivePolicy(policy: string | undefined): void {
    this.#livePolicy = policy;
  }

  /** `true` once in a hold-off interval: the next search settles again. Records the challenge on disk. */
  isFirstChallenge(now: string): boolean {
    const nowMs = Date.parse(now);
    if (isRecent(this.#challengedAtMs, nowMs)) {
      return false;
    }
    this.#challengedAtMs = nowMs;
    this.#state = { kind: 'unsettled' };
    this.#pendingHoldOff = 'mark';
    return true;
  }

  /** Settles by a reason row. A no-op unless `unsettled`, so no line prints twice. */
  settle(outcome: SessionAuthReason | 'authenticated', evidence?: string): void {
    if (this.#state.kind !== 'unsettled') {
      return;
    }
    this.#moveTo(
      outcome === 'authenticated' ? { kind: 'authenticated' } : { kind: 'unauthenticated', reason: outcome },
      outcome,
      evidence,
    );
  }

  /** The downgrade; a no-op unless `authenticated`. Returns whether it moved. */
  expire(evidence?: string): boolean {
    if (this.#state.kind !== 'authenticated') {
      return false;
    }
    this.#moveTo({ kind: 'unauthenticated', reason: 'expired' }, 'expired', evidence);
    return true;
  }

  /** The run-start hold-off check. Records no action: the field carries forward. */
  settleHeldOffIfDue(holdOffUntil: string | undefined, now: string): void {
    this.#challengedAtMs = isRecent(this.#challengedAtMs, Date.parse(now)) ? this.#challengedAtMs : undefined;
    if (holdOffUntil === undefined || !this.canProbe) {
      return;
    }
    const until = Date.parse(holdOffUntil);
    const nowMs = Date.parse(now);
    if (Number.isNaN(until) || Number.isNaN(nowMs)) {
      return;
    }
    if (isChallengeRecord(holdOffUntil)) {
      // Also when it is later than `now`: a clock that starts behind must not make it a hold-off.
      this.#challengedAtMs = isRecent(until, nowMs) ? Math.max(until, this.#challengedAtMs ?? until) : this.#challengedAtMs;
      return;
    }
    if (nowMs >= until) {
      return;
    }
    const written = new Date(until - AUTH_HOLD_OFF_MS).toISOString();
    this.settle('held-off', `until ${holdOffUntil}, written ${written}`);
  }

  /** The hold-off action no progress write has applied yet, or `undefined`. */
  pendingHoldOff(): HoldOffAction | undefined {
    return this.#pendingHoldOff;
  }

  /** Clears only when still that action, so one recorded after the read survives. */
  holdOffApplied(action: HoldOffAction): void {
    if (this.#pendingHoldOff === action) {
      this.#pendingHoldOff = undefined;
    }
  }

  /** Scrubs in place, so an `Error` keeps its identity and class. */
  redact<T>(thrown: T): T {
    return this.#forms.length === 0 ? thrown : (redactWith(thrown, this.#forms, new Set()) as T);
  }

  /** For server text that a log line quotes: withheld whole when a piece of the cookie is left in it. */
  redactEvidence(text: string): string {
    const scrubbed = scrub(text, this.#forms);
    return this.#forms.length > 0 && hasRemnant(scrubbed, this.#fragments) ? WITHHELD : scrubbed;
  }

  toJSON(): { readonly state: SessionAuthState } {
    return { state: this.#state };
  }

  toString(): string {
    return `SessionAuth(${describeState(this.#state)})`;
  }

  [inspect.custom](): string {
    return this.toString();
  }
}

function redactWith(thrown: unknown, forms: readonly string[], seen: Set<object>): unknown {
  if (typeof thrown === 'string') {
    return scrub(thrown, forms);
  }
  if (typeof thrown !== 'object' || thrown === null || seen.has(thrown) || !isWalkable(thrown)) {
    return thrown;
  }
  seen.add(thrown);
  const target = thrown as Record<string | symbol, unknown>;
  // `message` and `stack` are own properties of an Error, so this covers them.
  for (const key of Reflect.ownKeys(target)) {
    redactProperty(target, key, forms, seen);
  }
  return thrown;
}

function redactProperty(
  target: Record<string | symbol, unknown>,
  key: string | symbol,
  forms: readonly string[],
  seen: Set<object>,
): void {
  let current: unknown;
  try {
    current = target[key];
  } catch {
    return;
  }
  if (typeof current !== 'string' && (typeof current !== 'object' || current === null)) {
    return;
  }
  const next = redactWith(current, forms, seen);
  if (next === current) {
    return;
  }
  try {
    target[key] = next;
  } catch {
    // A frozen or accessor-only property: nothing more can be done here.
  }
}

/** Anything else (a socket, a response stream) is left whole: it could reach an unbounded graph. */
function isWalkable(value: object): boolean {
  if (value instanceof Error || Array.isArray(value)) {
    return true;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function describeState(state: SessionAuthState): string {
  return state.kind === 'unauthenticated' ? `unauthenticated (${state.reason})` : state.kind;
}

/** The state alone keeps the old line, so a grep on the state prefix still matches. */
function lineOf(state: SessionAuthState, evidence: string | undefined): string {
  return evidence === undefined ? describeState(state) : `${describeState(state)}: ${evidence}`;
}

/** Settles the shell-edge states `absent` and `malformed`; a valid value is unsettled. */
export function createSessionAuth(
  environment: Readonly<Record<string, string | undefined>>,
  options: SessionAuthOptions = {},
): SessionAuth {
  const { onSettle } = options;
  const value = (environment[SESSION_COOKIE_ENV_VAR] ?? '').trim();
  if (value === '' || !isCookieValue(value)) {
    const state: SessionAuthState = {
      kind: 'unauthenticated',
      reason: value === '' ? 'absent' : 'malformed',
    };
    // Settled at the edge: the line prints now, before the first request.
    onSettle?.(describeState(state), { outcome: state.reason, evidence: undefined });
    return new SessionAuth(undefined, state, onSettle);
  }
  return new SessionAuth(value, { kind: 'unsettled' }, onSettle);
}
