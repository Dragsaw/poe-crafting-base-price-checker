import { createFakeHttpPort, type HttpPort, type HttpResponse } from '@poe/contracts';
import { describe, expect, it, vi } from 'vitest';

import type { LocalDataStorePort } from '../ports/local-data-store.ts';
import { FakeClock } from '../test-support/fake-clock.ts';
import { PUBLISHED_AT, validBodies } from '../test-support/local-data-fixtures.ts';
import { ARTIFACT_KEYS, type ArtifactKey, LOCAL_DATA_ARTIFACTS } from './artifacts.ts';
import { createLocalDataHolder } from './local-data-holder.ts';

const BASE = 'https://pages.test/site/';
const NEW_VERSION = '2026-12-07T09:00:00.000Z';
const urlOf = (key: ArtifactKey): string => BASE + LOCAL_DATA_ARTIFACTS[key].path;
const status = (code: number): HttpResponse => ({ status: code, headers: {}, body: '' });

function fakeStore(initial?: string): LocalDataStorePort & { readonly saved: string[] } {
  const saved: string[] = [];
  return {
    saved,
    load: () => Promise.resolve(initial),
    save(text) {
      saved.push(text);
      return Promise.resolve();
    },
  };
}

async function fetchedOf(holder: { start(): Promise<{ readonly fetched: unknown }> }): Promise<unknown> {
  const report = await holder.start();
  return report.fetched;
}

async function refreshed(holder: { refresh(): Promise<{ readonly fetched: unknown }> }): Promise<unknown> {
  const report = await holder.refresh();
  return report.fetched;
}

const etagOf = (key: ArtifactKey, revision = 1): string => `W/"${key}-${String(revision)}"`;
const tagged = (body: unknown, etag: string): HttpResponse => ({ status: 200, headers: { etag }, body: JSON.stringify(body) });
const HOUR = 60 * 60 * 1000;

/** The six live bodies at `NEW_VERSION`, each with its first ETag. */
function taggedSite() {
  const bodies = validBodies(NEW_VERSION);
  const http = createFakeHttpPort();
  for (const key of ARTIFACT_KEYS) {
    http.respondTo('GET', urlOf(key), tagged(bodies[key], etagOf(key)));
  }
  return http;
}

type Site = ReturnType<typeof taggedSite>;

function answerAll(http: Site, response: HttpResponse, overrides: Partial<Record<ArtifactKey, HttpResponse>> = {}): void {
  for (const key of ARTIFACT_KEYS) {
    http.respondTo('GET', urlOf(key), overrides[key] ?? response);
  }
}

/** The `if-none-match` header of the latest request for each artifact. */
function sentEtags(http: Site): Partial<Record<ArtifactKey, string | undefined>> {
  return Object.fromEntries(ARTIFACT_KEYS.map((key) => [key, http.requests.findLast((request) => request.url === urlOf(key))?.headers['if-none-match']]));
}

const heldEtags = (): Record<ArtifactKey, string> => Object.fromEntries(ARTIFACT_KEYS.map((key) => [key, etagOf(key)])) as Record<ArtifactKey, string>;

function refreshRig(http: Site, store = fakeStore()) {
  const clock = new FakeClock();
  const builder = vi.fn(() => ({}));
  const holder = createLocalDataHolder({ http, store, clock, build: builder, baseUrl: BASE });
  return { holder, builder, store, clock };
}

describe('the conditional refresh (E04-REQ-01)', () => {
  it('sends no If-None-Match for an artifact with no held ETag', async () => {
    const http = taggedSite();
    const { holder } = refreshRig(http);
    await holder.start();
    expect(http.requests.map((request) => request.headers)).toEqual(ARTIFACT_KEYS.map(() => ({})));
  });

  it('sends each held ETag verbatim, and an all-304 set renews the fetch time without a build', async () => {
    const http = taggedSite();
    const { holder, builder, store, clock } = refreshRig(http);
    await holder.start();
    answerAll(http, status(304));
    clock.advance(HOUR);
    const report = await holder.refresh();
    expect(sentEtags(http)).toEqual(heldEtags());
    expect(report).toEqual({ fetched: { kind: 'unchanged', version: NEW_VERSION }, artifacts: Object.fromEntries(ARTIFACT_KEYS.map((key) => [LOCAL_DATA_ARTIFACTS[key].path, 304])) });
    expect(builder).toHaveBeenCalledTimes(1);
    expect(holder.current()).toMatchObject({ version: NEW_VERSION, fetchedAt: '2026-12-06T13:00:00.000Z' });
    expect(JSON.parse(store.saved[1] ?? '')).toEqual({ fetchedAt: '2026-12-06T13:00:00.000Z', artifacts: validBodies(NEW_VERSION), etags: heldEtags() });
  });

  it('swaps once when dataset.json changed, with the held bodies of the others', async () => {
    const http = taggedSite();
    const { holder, builder } = refreshRig(http);
    await holder.start();
    const before = holder.current();
    const LATER = '2026-12-07T10:00:00.000Z';
    answerAll(http, status(304), { dataset: tagged(validBodies(LATER).dataset, etagOf('dataset', 2)) });
    expect(await refreshed(holder)).toEqual({ kind: 'swapped', version: LATER, weights: 'present' });
    expect(builder).toHaveBeenCalledTimes(2);
    expect(holder.current()?.set.tracked).toEqual(before?.set.tracked);
    expect(holder.current()?.set.weights).toEqual(before?.set.weights);
    await holder.refresh();
    expect(sentEtags(http)).toEqual({ ...heldEtags(), dataset: etagOf('dataset', 2) });
  });

  it('swaps the Weights File out when a held one now answers 404', async () => {
    const http = taggedSite();
    const { holder } = refreshRig(http);
    await holder.start();
    answerAll(http, status(304), { weights: status(404) });
    expect(await refreshed(holder)).toEqual({ kind: 'swapped', version: NEW_VERSION, weights: 'absent' });
    expect(holder.current()?.set.weights).toBeUndefined();
  });

  it('renews a set that holds no Weights File when weights.json answers 503', async () => {
    const http = taggedSite();
    const bodies = validBodies(NEW_VERSION);
    answerAll(http, status(404), Object.fromEntries(ARTIFACT_KEYS.filter((key) => key !== 'weights').map((key) => [key, tagged(bodies[key], etagOf(key))])));
    const { holder, clock } = refreshRig(http);
    expect(await fetchedOf(holder)).toMatchObject({ kind: 'swapped', weights: 'absent' });
    answerAll(http, status(304), { weights: status(503) });
    clock.advance(HOUR);
    expect(await refreshed(holder)).toEqual({ kind: 'unchanged', version: NEW_VERSION });
    expect(holder.current()?.fetchedAt).toBe('2026-12-06T13:00:00.000Z');
  });

  it('counts a 304 for an artifact with no held body as not arrived', async () => {
    const http = createFakeHttpPort();
    answerAll(http, status(304));
    const { holder } = refreshRig(http);
    expect(await fetchedOf(holder)).toEqual({ kind: 'kept', reason: 'dataset.json did not arrive' });
    expect(holder.current()).toBeUndefined();
  });
});

describe('a failed refresh keeps the set and its ETags (E04-REQ-02, AD-36)', () => {
  it.each([
    ['tracked.json fails', { tracked: status(503) }],
    ['the new dataset.json is refused', { dataset: tagged({ schemaVersion: '1.0.0', entries: 'none' }, etagOf('dataset', 2)) }],
  ] satisfies [string, Partial<Record<ArtifactKey, HttpResponse>>][])('keeps them when %s', async (_label, overrides) => {
    const http = taggedSite();
    const { holder, store } = refreshRig(http);
    await holder.start();
    const before = holder.current();
    answerAll(http, status(304), { dataset: tagged(validBodies('2026-12-07T10:00:00.000Z').dataset, etagOf('dataset', 2)), ...overrides });
    expect(await refreshed(holder)).toMatchObject({ kind: 'kept' });
    expect(holder.current()).toBe(before);
    expect(store.saved).toHaveLength(1);
    answerAll(http, status(304));
    expect(await refreshed(holder)).toMatchObject({ kind: 'unchanged' });
    expect(sentEtags(http)).toEqual(heldEtags());
  });

  it('keeps them when the index builder throws on the changed set', async () => {
    const http = taggedSite();
    const { holder, builder } = refreshRig(http);
    await holder.start();
    const before = holder.current();
    builder.mockImplementation(() => {
      throw new Error('index failed');
    });
    answerAll(http, status(304), { dataset: tagged(validBodies('2026-12-07T10:00:00.000Z').dataset, etagOf('dataset', 2)) });
    expect(await refreshed(holder)).toEqual({ kind: 'kept', reason: 'index failed' });
    expect(holder.current()).toBe(before);
    answerAll(http, status(304));
    await holder.refresh();
    expect(sentEtags(http)).toEqual(heldEtags());
  });
});

describe('a restart (E04-REQ-03)', () => {
  it('keeps the persisted fetch time and sends the persisted ETags back', async () => {
    const http = taggedSite();
    answerAll(http, status(304));
    const persisted = JSON.stringify({ fetchedAt: '2026-12-06T02:00:00.000Z', artifacts: validBodies(), etags: heldEtags() });
    const { promise, resolve } = Promise.withResolvers<HttpResponse>();
    const send = http.send.bind(http);
    const paused: HttpPort = {
      async send(request) {
        await promise;
        return send(request);
      },
    };
    const holder = createLocalDataHolder({ http: paused, store: fakeStore(persisted), clock: new FakeClock(), build: () => ({}), baseUrl: BASE });
    const started = holder.start();
    await vi.waitFor(() => {
      expect(holder.current()?.fetchedAt).toBe('2026-12-06T02:00:00.000Z');
    });
    resolve(status(304));
    const report = await started;
    expect(report.fetched).toEqual({ kind: 'unchanged', version: PUBLISHED_AT });
    expect(sentEtags(http)).toEqual(heldEtags());
  });

  it('loads a story 2.4 file with no ETags and sends none', async () => {
    const http = taggedSite();
    const { holder } = refreshRig(http, fakeStore(JSON.stringify({ fetchedAt: '2026-12-06T22:00:00.000Z', artifacts: validBodies() })));
    const report = await holder.start();
    expect(report.persisted).toBe(PUBLISHED_AT);
    expect(http.requests.map((request) => request.headers)).toEqual(ARTIFACT_KEYS.map(() => ({})));
  });
});
