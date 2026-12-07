import { type HttpPort, IsoTimestampSchema } from '@poe/contracts';
import { z } from 'zod';

import { type IndexBuilder, type LocalData, localDataOf } from '../../domain/local-data.ts';
import type { ClockPort } from '../ports/clock.ts';
import type { LocalDataStorePort } from '../ports/local-data-store.ts';
import { ARTIFACT_KEYS, type ArtifactKey, type ArtifactsValidation, LOCAL_DATA_ARTIFACTS, type RawArtifacts, validateArtifacts } from './artifacts.ts';

/** `etags` is absent in a file written before story 4.1. */
const PersistedSchema = z.object({
  fetchedAt: IsoTimestampSchema,
  artifacts: z.record(z.string(), z.unknown()),
  etags: z.record(z.string(), z.string()).optional(),
});

/** What one check did: a swap, an all-unchanged set that renewed the fetch time, or why the current set was kept (AD-36). */
export type FetchOutcome =
  | { readonly kind: 'swapped'; readonly version: string; readonly weights: 'present' | 'absent' }
  | { readonly kind: 'unchanged'; readonly version: string }
  | { readonly kind: 'kept'; readonly reason: string };

/** Per artifact path: the HTTP status, or `failed` for a request that threw. */
type ArtifactStatuses = Readonly<Record<string, number | 'failed'>>;

export interface LocalDataRefreshReport {
  readonly fetched: FetchOutcome;
  readonly artifacts: ArtifactStatuses;
}

export interface LocalDataStartReport extends LocalDataRefreshReport {
  /** The version loaded from `userData`, or `undefined` for none. */
  readonly persisted: string | undefined;
}

export interface LocalDataHolder<I> {
  /** Synchronous: a tap never awaits Local Data (INV-6). */
  current(): LocalData<I> | undefined;
  /** Loads the persisted set, then makes the first check. Never rejects. */
  start(): Promise<LocalDataStartReport>;
  /** One conditional check of the six artifacts. Never rejects. One call at a time; the refresher guarantees it. */
  refresh(): Promise<LocalDataRefreshReport>;
}

export interface LocalDataHolderDependencies<I> {
  readonly http: HttpPort;
  readonly store: LocalDataStorePort;
  readonly clock: Pick<ClockPort, 'isoNow'>;
  readonly build: IndexBuilder<I>;
  readonly baseUrl: string;
}

/** One artifact of the current set as received, with the ETag it came with. */
interface HeldArtifact {
  readonly body: unknown;
  readonly etag: string | undefined;
}

type Held = Partial<Readonly<Record<ArtifactKey, HeldArtifact>>>;

/** A 404 is absent (AD-24); a 304 is the held copy; any other failure did not arrive, which never replaces a set. */
type Fetched =
  | { readonly kind: 'body'; readonly value: unknown; readonly etag: string | undefined }
  | { readonly kind: 'unchanged'; readonly held: HeldArtifact }
  | { readonly kind: 'absent' }
  | { readonly kind: 'not-arrived' };

interface ArtifactResponse {
  readonly fetched: Fetched;
  readonly status: number | 'failed';
}

function parsedBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // The raw text fails `validateArtifacts` as invalid, as a body that is not JSON should.
    return text;
  }
}

function fetchedOf(status: number, body: string, etag: string | undefined, held: HeldArtifact | undefined): Fetched {
  if (status === 304) {
    return held === undefined ? { kind: 'not-arrived' } : { kind: 'unchanged', held };
  }
  if (status === 404) {
    return { kind: 'absent' };
  }
  return status >= 200 && status < 300 ? { kind: 'body', value: parsedBody(body), etag } : { kind: 'not-arrived' };
}

async function fetchArtifact(http: HttpPort, url: string, held: HeldArtifact | undefined): Promise<ArtifactResponse> {
  try {
    const headers: Record<string, string> = {};
    if (held?.etag !== undefined) {
      headers['if-none-match'] = held.etag;
    }
    const response = await http.send({ method: 'GET', url, headers });
    return { status: response.status, fetched: fetchedOf(response.status, response.body, response.headers.etag, held) };
  } catch {
    return { status: 'failed', fetched: { kind: 'not-arrived' } };
  }
}

/** What one artifact adds to the candidate set. */
type Part =
  | { readonly kind: 'add'; readonly artifact: HeldArtifact; readonly isNew: boolean }
  | { readonly kind: 'leave-out' }
  | { readonly kind: 'not-arrived' };

function partOf(key: ArtifactKey, fetched: Fetched | undefined, isHeld: boolean): Part {
  switch (fetched?.kind) {
    case 'body': {
      return { kind: 'add', artifact: { body: fetched.value, etag: fetched.etag }, isNew: true };
    }
    case 'unchanged': {
      return { kind: 'add', artifact: fetched.held, isNew: false };
    }
    case 'absent': {
      return { kind: 'leave-out' };
    }
    default: {
      // An optional artifact that is not held has nothing to protect, so its failure counts as absent.
      return { kind: isHeld || LOCAL_DATA_ARTIFACTS[key].required ? 'not-arrived' : 'leave-out' };
    }
  }
}

/** The candidate set: the new bodies and the held ones behind each `304`, with their ETags. */
type Candidate = { readonly notArrived: string } | { readonly parts: Held; readonly isChanged: boolean };

function candidateOf(responses: readonly ArtifactResponse[], held: Held): Candidate {
  const parts: Partial<Record<ArtifactKey, HeldArtifact>> = {};
  let isChanged = false;
  for (const [index, key] of ARTIFACT_KEYS.entries()) {
    const part = partOf(key, responses[index]?.fetched, held[key] !== undefined);
    if (part.kind === 'not-arrived') {
      return { notArrived: LOCAL_DATA_ARTIFACTS[key].path };
    }
    if (part.kind === 'add') {
      parts[key] = part.artifact;
      isChanged ||= part.isNew;
    } else {
      // A held artifact that is now absent is a change too.
      isChanged ||= held[key] !== undefined;
    }
  }
  return { parts, isChanged };
}

const bodiesOf = (parts: Held): RawArtifacts => Object.fromEntries(Object.entries(parts).map(([key, artifact]) => [key, artifact.body]));

/** Only the bodies that validated stay held, so a `304` always has a held body behind it. */
function heldOf(valid: RawArtifacts, etags: Readonly<Partial<Record<string, string>>>): Held {
  return Object.fromEntries(
    ARTIFACT_KEYS.filter((key) => valid[key] !== undefined).map((key) => [key, { body: valid[key], etag: etags[key] }]),
  );
}

const etagsOf = (parts: Held): Partial<Record<string, string>> =>
  Object.fromEntries(Object.entries(parts).flatMap(([key, artifact]) => (artifact.etag === undefined ? [] : [[key, artifact.etag]])));

/** A failed save leaves the swap standing; the next start fetches again. */
async function save(store: LocalDataStorePort, fetchedAt: string, held: Held): Promise<void> {
  try {
    await store.save(`${JSON.stringify({ fetchedAt, artifacts: bodiesOf(held), etags: etagsOf(held) })}\n`);
  } catch {
    // Nothing to undo.
  }
}

async function fetchAll(dependencies: LocalDataHolderDependencies<unknown>, held: Held): Promise<readonly ArtifactResponse[]> {
  return Promise.all(ARTIFACT_KEYS.map((key) => fetchArtifact(dependencies.http, dependencies.baseUrl + LOCAL_DATA_ARTIFACTS[key].path, held[key])));
}

const statusesOf = (responses: readonly ArtifactResponse[]): ArtifactStatuses =>
  Object.fromEntries(ARTIFACT_KEYS.map((key, index) => [LOCAL_DATA_ARTIFACTS[key].path, responses[index]?.status ?? 'failed']));

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export function createLocalDataHolder<I>(dependencies: LocalDataHolderDependencies<I>): LocalDataHolder<I> {
  let current: LocalData<I> | undefined;
  let held: Held = {};

  /** Builds before the assignments, so a builder that throws leaves the current set and its ETags in place. */
  function swap(validation: Extract<ArtifactsValidation, { ok: true }>, etags: Readonly<Partial<Record<string, string>>>, fetchedAt: string): LocalData<I> {
    const next = localDataOf(validation.set, dependencies.build, fetchedAt);
    current = next;
    held = heldOf(validation.valid, etags);
    return next;
  }

  async function loadPersisted(): Promise<string | undefined> {
    try {
      const text = await dependencies.store.load();
      const persisted = PersistedSchema.safeParse(text === undefined ? undefined : JSON.parse(text));
      if (!persisted.success) {
        return undefined;
      }
      const validation = validateArtifacts(persisted.data.artifacts);
      return validation.ok ? swap(validation, persisted.data.etags ?? {}, persisted.data.fetchedAt).version : undefined;
    } catch {
      return undefined;
    }
  }

  async function check(candidate: Candidate): Promise<FetchOutcome> {
    if ('notArrived' in candidate) {
      return { kind: 'kept', reason: `${candidate.notArrived} did not arrive` };
    }
    const fetchedAt = dependencies.clock.isoNow();
    if (current !== undefined && !candidate.isChanged) {
      current = { ...current, fetchedAt };
      await save(dependencies.store, fetchedAt, held);
      return { kind: 'unchanged', version: current.version };
    }
    const validation = validateArtifacts(bodiesOf(candidate.parts));
    if (!validation.ok) {
      return { kind: 'kept', reason: `${validation.path} refused (${validation.reason})` };
    }
    const next = swap(validation, etagsOf(candidate.parts), fetchedAt);
    await save(dependencies.store, fetchedAt, held);
    return { kind: 'swapped', version: next.version, weights: next.set.weights === undefined ? 'absent' : 'present' };
  }

  async function refresh(): Promise<LocalDataRefreshReport> {
    let artifacts: ArtifactStatuses = {};
    try {
      const responses = await fetchAll(dependencies, held);
      artifacts = statusesOf(responses);
      return { fetched: await check(candidateOf(responses, held)), artifacts };
    } catch (error) {
      return { fetched: { kind: 'kept', reason: reasonOf(error) }, artifacts };
    }
  }

  return {
    current: () => current,
    async start() {
      const persisted = await loadPersisted();
      return { persisted, ...(await refresh()) };
    },
    refresh,
  };
}
