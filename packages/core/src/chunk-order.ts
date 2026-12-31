import { canonicalKey, compareCanonicalKeys, compareTrackedEntries } from '@poe/contracts';
import type { DatasetEntry, TrackedEntry } from '@poe/contracts';

import { DAY_MS } from './clock.ts';

/** The chunk runner's selection order: Refresh Rotation rows and ordering (AD-7, FR-17). */

/** The bounded retry interval for row 3 (AD-7). */
export const UNRESOLVABLE_RETRY_MS = DAY_MS;

/** What the order itself reads of an entry. */
type CuratedEntry = Pick<TrackedEntry, 'status'>;

/** Structural, so the sync profile descriptor (AD-46) satisfies it with no import of `sync`. */
interface EntryOrder<Entry> {
  readonly keyOf: (entry: Entry) => string;
  /** Breaks a tie between entries attempted at the same instant. */
  readonly compareEntries: (left: Entry, right: Entry) => number;
}

const TRACKED_ENTRY_ORDER: EntryOrder<TrackedEntry> = { keyOf: canonicalKey, compareEntries: compareTrackedEntries };

export interface ChunkOrderInput<Entry extends CuratedEntry = TrackedEntry> {
  readonly tracked: readonly Entry[];
  /** The published dataset's entries. Empty means every entry is never-attempted. */
  readonly dataset: readonly DatasetEntry[];
  /** The entry keys the current pass has completed. */
  readonly completed: readonly string[];
  /** The current instant, ISO-8601 UTC. */
  readonly now: string;
  /** The `pnpm sync` stale-pinned rule (AD-7): row 1 keeps pinned entries older than this (ms). */
  readonly pinnedMaxAgeMs?: number;
}

export interface ChunkOrder<Entry extends CuratedEntry = TrackedEntry> {
  /** Row 1, in visiting order. Subject to the runner's runtime truncation. */
  readonly pinned: readonly Entry[];
  /** Rows 2 then 3, in visiting order. */
  readonly rotation: readonly Entry[];
  /** The completed keys still in force, in canonical-key order; empty when a new pass started. */
  readonly completed: readonly string[];
  /** `true` when every due row 2–3 entry was complete, so the pass restarted. */
  readonly newPass: boolean;
}

interface Placed<Entry> {
  readonly entry: Entry;
  readonly key: string;
  /** Milliseconds since the epoch, or `undefined` for never attempted. */
  readonly attemptedAt: number | undefined;
}

function compareOldestFirst<Entry>(left: Placed<Entry>, right: Placed<Entry>, order: EntryOrder<Entry>): number {
  if (left.attemptedAt !== right.attemptedAt) {
    if (left.attemptedAt === undefined) {
      return -1;
    }
    return right.attemptedAt === undefined ? 1 : left.attemptedAt - right.attemptedAt;
  }
  return order.compareEntries(left.entry, right.entry);
}

const entriesOf = <Entry>(placed: readonly Placed<Entry>[], order: EntryOrder<Entry>): Entry[] =>
  placed.toSorted((left, right) => compareOldestFirst(left, right, order)).map((item) => item.entry);

/** Row 1's filter: every pinned entry, or only the stale ones when a maximum age is given. */
function isStalePinned(attemptedAt: number | undefined, now: number, maxAgeMs: number | undefined): boolean {
  return maxAgeMs === undefined || attemptedAt === undefined || now - attemptedAt > maxAgeMs;
}

type Bucket = 'pinned' | 'active' | 'unresolvable';

interface Classified {
  /** Whether the key belongs to a pass: rows 2–3, due or not. */
  readonly inRotation: boolean;
  /** The row the entry is visited in now, or `undefined` when none. */
  readonly bucket: Bucket | undefined;
}

function classify(
  entry: CuratedEntry,
  published: DatasetEntry | undefined,
  attemptedAt: number | undefined,
  clock: { readonly now: number; readonly pinnedMaxAgeMs: number | undefined },
): Classified {
  const { now, pinnedMaxAgeMs } = clock;
  if (published?.price.state === 'unresolvable') {
    const isDue = attemptedAt === undefined || now - attemptedAt >= UNRESOLVABLE_RETRY_MS;
    return { inRotation: true, bucket: isDue ? 'unresolvable' : undefined };
  }
  if (entry.status === 'pinned') {
    return { inRotation: false, bucket: isStalePinned(attemptedAt, now, pinnedMaxAgeMs) ? 'pinned' : undefined };
  }
  return { inRotation: true, bucket: 'active' };
}

interface Buckets<Entry> extends Record<Bucket, Placed<Entry>[]> {
  readonly rotationKeys: Set<string>;
}

function bucketTracked<Entry extends CuratedEntry>(
  input: ChunkOrderInput<Entry>,
  order: EntryOrder<Entry>,
  now: number,
): Buckets<Entry> {
  const byKey = new Map(input.dataset.map((entry) => [entry.entryKey, entry]));
  const buckets: Buckets<Entry> = { pinned: [], active: [], unresolvable: [], rotationKeys: new Set<string>() };

  for (const entry of input.tracked) {
    if (entry.status === 'pruned') {
      continue;
    }
    const key = order.keyOf(entry);
    const published = byKey.get(key);
    const attemptedAt =
      published?.lastAttemptedAt === undefined ? undefined : Date.parse(published.lastAttemptedAt);
    const { inRotation, bucket } = classify(entry, published, attemptedAt, { now, pinnedMaxAgeMs: input.pinnedMaxAgeMs });
    if (inRotation) {
      buckets.rotationKeys.add(key);
    }
    if (bucket !== undefined) {
      buckets[bucket].push({ entry, key, attemptedAt });
    }
  }
  return buckets;
}

function orderEntries<Entry extends CuratedEntry>(
  input: ChunkOrderInput<Entry>,
  order: EntryOrder<Entry>,
): ChunkOrder<Entry> {
  const { pinned, active, unresolvable, rotationKeys } = bucketTracked(input, order, Date.parse(input.now));

  const done = new Set(input.completed);
  const completed = [...rotationKeys].filter((key) => done.has(key)).toSorted(compareCanonicalKeys);
  const due = [...active, ...unresolvable];
  const isNewPass = due.length > 0 && due.every((item) => done.has(item.key));
  const isOpen = (item: Placed<Entry>): boolean => isNewPass || !done.has(item.key);

  return {
    pinned: entriesOf(pinned, order),
    rotation: [
      ...entriesOf(active.filter((item) => isOpen(item)), order),
      ...entriesOf(unresolvable.filter((item) => isOpen(item)), order),
    ],
    completed: isNewPass ? [] : completed,
    newPass: isNewPass,
  };
}

/** Without `order` the entries are crafting bases; any other entry type has to bring its own. */
export function chunkOrder(input: ChunkOrderInput): ChunkOrder;
export function chunkOrder<Entry extends CuratedEntry>(
  input: ChunkOrderInput<Entry>,
  order: EntryOrder<Entry>,
): ChunkOrder<Entry>;
export function chunkOrder(input: ChunkOrderInput, order: EntryOrder<TrackedEntry> = TRACKED_ENTRY_ORDER): ChunkOrder {
  return orderEntries(input, order);
}

/** The runtime `pinned` truncation (AD-7): it reserves one search for waiting rotation work. */
export function pinnedToKeep(left: number, remaining: number): number {
  return remaining >= left + 1 ? left : Math.min(left, Math.max(remaining - 1, 0));
}
