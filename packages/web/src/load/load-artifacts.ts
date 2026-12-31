import { parseEnvelope } from '@poe/contracts';

import {
  ARTIFACT_ORDER,
  ARTIFACTS,
  type ArtifactDescriptor,
  type DescriptorSet,
  type LoadedSet,
  type TolerableKeyOf,
} from './artifacts';

/** One load, one outcome, never a rejection; `no-cache` fetches accept CDN staleness (AD-24). */

// `version`: unknown major or bad `schemaVersion`; `content`: invalid body;
// `missing`: a required artifact answered 404.
export type RefusalCause = 'version' | 'content' | 'missing';

export type LoadOutcome = LoadOutcomeOf<typeof ARTIFACTS>;

export type LoadOutcomeOf<D extends DescriptorSet> =
  | {
      readonly kind: 'ready';
      readonly set: LoadedSet<D>;
      /** The tolerable artifacts that were absent, in the order of the set. */
      readonly absent: readonly TolerableKeyOf<D>[];
    }
  | {
      readonly kind: 'refused';
      readonly path: string;
      readonly cause: RefusalCause;
      /** The declared `schemaVersion`, `undefined` if not a string; a file may declare any one. */
      readonly declared: string | undefined;
      readonly expected: string;
    }
  | { readonly kind: 'failed'; readonly path: string };

/** One artifact's result, before precedence across the set is applied. */
type Fetched =
  | { readonly kind: 'valid'; readonly value: unknown }
  | { readonly kind: 'absent' }
  | { readonly kind: 'not-arrived' }
  | { readonly kind: 'invalid'; readonly cause: 'version' | 'content'; readonly declared: string | undefined };

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface LoadOptions {
  readonly fetch?: FetchLike;
  /** The site base. Vite's `import.meta.env.BASE_URL` unless a test overrides it. */
  readonly baseUrl?: string;
  /** Aborts every in-flight fetch of a superseded load. */
  readonly signal?: AbortSignal;
}

/** The file's `schemaVersion` string, or `undefined` where it is missing or not a string. */
function declaredVersion(data: unknown): string | undefined {
  if (typeof data === 'object' && data !== null && 'schemaVersion' in data) {
    const version = data.schemaVersion;
    if (typeof version === 'string') {
      return version;
    }
  }
  return undefined;
}

/** `BASE_URL + path`, resolved against the document so Node's fetch accepts it in tests too. */
export function artifactUrl(baseUrl: string, path: string): string {
  return new URL(baseUrl + path, document.baseURI).href;
}

/** The response body, or the terminal `Fetched` where the artifact is absent or did not arrive. */
async function readBody(baseUrl: string, path: string, fetchImpl: FetchLike, init: RequestInit): Promise<string | Fetched> {
  try {
    const response = await fetchImpl(artifactUrl(baseUrl, path), init);
    // 404 is absent. Any other non-OK status did not arrive.
    if (response.status === 404) {
      return { kind: 'absent' };
    }
    return response.ok ? await response.text() : { kind: 'not-arrived' };
  } catch {
    return { kind: 'not-arrived' };
  }
}

function parseBody(descriptor: ArtifactDescriptor, body: string): Fetched {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    // Not JSON at all: nothing declared, and the fault is the content.
    return { kind: 'invalid', cause: 'content', declared: undefined };
  }
  const result = parseEnvelope(descriptor.schema, data, descriptor.expected);
  return result.ok ? { kind: 'valid', value: result.value } : refusedFetch(result, declaredVersion(data));
}

function refusedFetch(result: Extract<ReturnType<typeof parseEnvelope>, { readonly ok: false }>, declared: string | undefined): Fetched {
  // Exhaustive by construction: a new `parseEnvelope` reason fails the
  // `never` default at compile time rather than becoming a silent `version`.
  switch (result.reason) {
    case 'unknown-major':
    case 'malformed-version': {
      return { kind: 'invalid', cause: 'version', declared };
    }
    case 'invalid': {
      // Covers both a failed version probe (no string version declared) and a
      // failed shape parse at the expected major. A non-object body or a
      // non-string version reads as `version` on purpose (item 22 review).
      return { kind: 'invalid', cause: declared === undefined ? 'version' : 'content', declared };
    }
    default: {
      return result satisfies never;
    }
  }
}

async function fetchOne(
  descriptor: ArtifactDescriptor,
  fetchImpl: FetchLike,
  baseUrl: string,
  signal: AbortSignal | undefined,
): Promise<Fetched> {
  const init: RequestInit = signal === undefined ? { cache: 'no-cache' } : { cache: 'no-cache', signal };
  const body = await readBody(baseUrl, descriptor.path, fetchImpl, init);
  return typeof body === 'string' ? parseBody(descriptor, body) : body;
}

/** One key of the set, its descriptor and what its fetch gave. */
interface Settled<K extends string> {
  readonly key: K;
  readonly descriptor: ArtifactDescriptor;
  readonly result: Fetched;
}

/** Not-arrived gives the failure screen, then invalid or required-absent the refusal (AD-24). */
function classify<D extends DescriptorSet>(settled: readonly Settled<keyof D & string>[]): LoadOutcomeOf<D> {
  for (const { descriptor, result } of settled) {
    if (result.kind === 'not-arrived') {
      return { kind: 'failed', path: descriptor.path };
    }
  }

  for (const { descriptor, result } of settled) {
    if (result.kind === 'invalid') {
      return {
        kind: 'refused',
        path: descriptor.path,
        cause: result.cause,
        declared: result.declared,
        expected: descriptor.expected,
      };
    }
    if (result.kind === 'absent' && descriptor.class === 'required') {
      return {
        kind: 'refused',
        path: descriptor.path,
        cause: 'missing',
        declared: undefined,
        expected: descriptor.expected,
      };
    }
  }

  const set: Record<string, unknown> = {};
  const absent: TolerableKeyOf<D>[] = [];
  for (const { key, result } of settled) {
    if (result.kind === 'valid') {
      set[key] = result.value;
    } else {
      // Only a tolerable artifact can reach here absent: the loop above refused the rest.
      set[key] = undefined;
      absent.push(key as TolerableKeyOf<D>);
    }
  }
  return { kind: 'ready', set: set as LoadedSet<D>, absent };
}

/** Loads one descriptor set. When several files fail, the outcome names the first in `order`, which lists every key. */
export async function loadDescriptorSet<D extends DescriptorSet>(
  descriptors: D,
  order: readonly (keyof D & string)[],
  options: LoadOptions = {},
): Promise<LoadOutcomeOf<D>> {
  const fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  const baseUrl = options.baseUrl ?? import.meta.env.BASE_URL;
  const settled = await Promise.all(
    order.map(async (key) => {
      const descriptor = descriptors[key] as ArtifactDescriptor;
      return { key, descriptor, result: await fetchOne(descriptor, fetchImpl, baseUrl, options.signal) };
    }),
  );
  return classify<D>(settled);
}

/** The seven files of Crafting Bases. */
export function loadArtifacts(options: LoadOptions = {}): Promise<LoadOutcome> {
  return loadDescriptorSet(ARTIFACTS, ARTIFACT_ORDER, options);
}
