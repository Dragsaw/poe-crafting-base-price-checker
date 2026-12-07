import { type HttpPort, IsoTimestampSchema } from '@poe/contracts';
import { z } from 'zod';

import { type IndexBuilder, type LocalData, localDataOf } from '../../domain/local-data.ts';
import type { ClockPort } from '../ports/clock.ts';
import type { LocalDataStorePort } from '../ports/local-data-store.ts';
import { ARTIFACT_KEYS, type ArtifactKey, type ArtifactsValidation, LOCAL_DATA_ARTIFACTS, type RawArtifacts, validateArtifacts } from './artifacts.ts';

const PersistedSchema = z.object({
  fetchedAt: IsoTimestampSchema,
  artifacts: z.record(z.string(), z.unknown()),
});

/** What the start fetch did: a swap, or why the current set was kept (AD-36). */
type FetchOutcome =
  | { readonly kind: 'swapped'; readonly version: string; readonly weights: 'present' | 'absent' }
  | { readonly kind: 'kept'; readonly reason: string };

export interface LocalDataStartReport {
  /** The version loaded from `userData`, or `undefined` for none. */
  readonly persisted: string | undefined;
  readonly fetched: FetchOutcome;
}

export interface LocalDataHolder<I> {
  /** Synchronous: a tap never awaits Local Data (INV-6). */
  current(): LocalData<I> | undefined;
  /** Loads the persisted set, then fetches the six artifacts once. Never rejects. */
  start(): Promise<LocalDataStartReport>;
}

export interface LocalDataHolderDependencies<I> {
  readonly http: HttpPort;
  readonly store: LocalDataStorePort;
  readonly clock: Pick<ClockPort, 'isoNow'>;
  readonly build: IndexBuilder<I>;
  readonly baseUrl: string;
}

/** A 404 is absent (AD-24); any other failure did not arrive, which never replaces a set. */
type Fetched = { readonly kind: 'body'; readonly value: unknown } | { readonly kind: 'absent' } | { readonly kind: 'not-arrived' };

async function fetchArtifact(http: HttpPort, url: string): Promise<Fetched> {
  try {
    const response = await http.send({ method: 'GET', url, headers: {} });
    if (response.status === 404) {
      return { kind: 'absent' };
    }
    if (response.status < 200 || response.status >= 300) {
      return { kind: 'not-arrived' };
    }
    try {
      return { kind: 'body', value: JSON.parse(response.body) };
    } catch {
      // The raw text fails `validateArtifacts` as invalid, as a body that is not JSON should.
      return { kind: 'body', value: response.body };
    }
  } catch {
    return { kind: 'not-arrived' };
  }
}

/** The six bodies, or the first artifact that did not arrive. */
async function fetchRaw(
  http: HttpPort,
  baseUrl: string,
  hasCurrent: boolean,
): Promise<{ readonly raw: RawArtifacts } | { readonly notArrived: string }> {
  const fetched = await Promise.all(ARTIFACT_KEYS.map((key) => fetchArtifact(http, baseUrl + LOCAL_DATA_ARTIFACTS[key].path)));
  const raw: Partial<Record<ArtifactKey, unknown>> = {};
  for (const [index, key] of ARTIFACT_KEYS.entries()) {
    const result = fetched[index];
    // With no current set there is no Weights File to protect, so a missing optional one counts as absent.
    if (result?.kind === 'not-arrived' && (hasCurrent || LOCAL_DATA_ARTIFACTS[key].required)) {
      return { notArrived: LOCAL_DATA_ARTIFACTS[key].path };
    }
    if (result?.kind === 'body') {
      raw[key] = result.value;
    }
  }
  return { raw };
}

/** A failed save leaves the swap standing; the next start fetches again. */
async function save(store: LocalDataStorePort, fetchedAt: string, artifacts: RawArtifacts): Promise<void> {
  try {
    await store.save(`${JSON.stringify({ fetchedAt, artifacts })}\n`);
  } catch {
    // Nothing to undo.
  }
}

export function createLocalDataHolder<I>(dependencies: LocalDataHolderDependencies<I>): LocalDataHolder<I> {
  let current: LocalData<I> | undefined;

  /** Builds before the one assignment, so a builder that throws leaves the current set in place. */
  function swap(validation: Extract<ArtifactsValidation, { ok: true }>, fetchedAt: string): LocalData<I> {
    const next = localDataOf(validation.set, dependencies.build, fetchedAt);
    current = next;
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
      return validation.ok ? swap(validation, persisted.data.fetchedAt).version : undefined;
    } catch {
      return undefined;
    }
  }

  async function fetchLatest(): Promise<FetchOutcome> {
    try {
      const fetched = await fetchRaw(dependencies.http, dependencies.baseUrl, current !== undefined);
      if ('notArrived' in fetched) {
        return { kind: 'kept', reason: `${fetched.notArrived} did not arrive` };
      }
      const validation = validateArtifacts(fetched.raw);
      if (!validation.ok) {
        return { kind: 'kept', reason: `${validation.path} refused (${validation.reason})` };
      }
      const fetchedAt = dependencies.clock.isoNow();
      const next = swap(validation, fetchedAt);
      await save(dependencies.store, fetchedAt, validation.valid);
      return { kind: 'swapped', version: next.version, weights: next.set.weights === undefined ? 'absent' : 'present' };
    } catch (error) {
      return { kind: 'kept', reason: error instanceof Error ? error.message : String(error) };
    }
  }

  return {
    current: () => current,
    async start() {
      const persisted = await loadPersisted();
      const fetched = await fetchLatest();
      return { persisted, fetched };
    },
  };
}
