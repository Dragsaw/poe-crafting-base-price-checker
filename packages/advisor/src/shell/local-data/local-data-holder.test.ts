import { createFakeHttpPort, type HttpPort, type HttpResponse } from '@poe/contracts';
import { describe, expect, it, vi } from 'vitest';

import type { LocalDataSet } from '../../domain/local-data.ts';
import type { LocalDataStorePort } from '../ports/local-data-store.ts';
import { FakeClock } from '../test-support/fake-clock.ts';
import { PUBLISHED_AT, validBodies } from '../test-support/local-data-fixtures.ts';
import { ARTIFACT_KEYS, type ArtifactKey, LOCAL_DATA_ARTIFACTS } from './artifacts.ts';
import { createLocalDataHolder } from './local-data-holder.ts';

const BASE = 'https://pages.test/site/';
const NEW_VERSION = '2026-12-07T09:00:00.000Z';
const urlOf = (key: ArtifactKey): string => BASE + LOCAL_DATA_ARTIFACTS[key].path;

const ok = (body: unknown): HttpResponse => ({ status: 200, headers: {}, body: typeof body === 'string' ? body : JSON.stringify(body) });
const status = (code: number): HttpResponse => ({ status: code, headers: {}, body: '' });

/** The six live bodies at `NEW_VERSION`, with `overrides` per artifact. */
function site(overrides: Partial<Record<ArtifactKey, HttpResponse>> = {}): HttpPort & { readonly requests: readonly { readonly url: string }[] } {
  const bodies = validBodies(NEW_VERSION);
  const http = createFakeHttpPort();
  for (const key of ARTIFACT_KEYS) {
    http.respondTo('GET', urlOf(key), overrides[key] ?? ok(bodies[key]));
  }
  return http;
}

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

const persistedText = (): string => JSON.stringify({ fetchedAt: '2026-12-06T22:00:00.000Z', artifacts: validBodies() });

const byCodeUnit = (a: string, b: string): number => Number(a > b) - Number(a < b);

/** Throws on the fetched set only, so the persisted one still builds. */
function failOnNewSet(set: LocalDataSet): unknown {
  if (set.dataset.generatedAt === NEW_VERSION) {
    throw new Error('index failed');
  }
  return {};
}

async function fetchedOf(holder: { start(): Promise<{ readonly fetched: unknown }> }): Promise<unknown> {
  const report = await holder.start();
  return report.fetched;
}

function savedArtifactKeys(saved = '{}'): string[] {
  const parsed = JSON.parse(saved) as { readonly artifacts: object };
  return Object.keys(parsed.artifacts);
}

function rig<S extends LocalDataStorePort>(http: HttpPort, store: S, build: (set: LocalDataSet) => unknown = () => ({})) {
  const builder = vi.fn(build);
  const holder = createLocalDataHolder({ http, store, clock: new FakeClock(), build: builder, baseUrl: BASE });
  return { holder, builder, store };
}

describe('the start fetch (E02-REQ-16)', () => {
  it('fetches exactly the six artifacts, builds once, swaps and persists the set with its time', async () => {
    const http = site();
    const { holder, builder, store } = rig(http, fakeStore());
    const report = await holder.start();
    expect(http.requests.map((request) => request.url).toSorted(byCodeUnit)).toEqual(ARTIFACT_KEYS.map((key) => urlOf(key)).toSorted(byCodeUnit));
    expect(builder).toHaveBeenCalledTimes(1);
    expect(report).toEqual({
      persisted: undefined,
      fetched: { kind: 'swapped', version: NEW_VERSION, weights: 'present' },
      artifacts: Object.fromEntries(ARTIFACT_KEYS.map((key) => [LOCAL_DATA_ARTIFACTS[key].path, 200])),
    });
    expect(holder.current()).toMatchObject({ version: NEW_VERSION, fetchedAt: '2026-12-06T12:00:00.000Z' });
    expect(store.saved).toHaveLength(1);
    expect(JSON.parse(store.saved[0] ?? '')).toEqual({ fetchedAt: '2026-12-06T12:00:00.000Z', artifacts: validBodies(NEW_VERSION), etags: {} });
  });

  it.each([
    ['dataset.json is invalid', { dataset: ok({ schemaVersion: '1.0.0', entries: 'none' }) }],
    ['dataset.json is not JSON', { dataset: ok('<html>') }],
    ['config.json has an unknown major', { config: ok({ schemaVersion: '2.0.0', league: 'Forbidden Rites', minChunkSearches: 1 }) }],
    ['tracked.json answers 404', { tracked: status(404) }],
    ['weights.json answers 503', { weights: status(503) }],
    ['catalogue/stats.json answers 500', { catalogueStats: status(500) }],
  ] satisfies [string, Partial<Record<ArtifactKey, HttpResponse>>][])('keeps the persisted set when %s, and saves nothing', async (_label, overrides) => {
    const { holder, store } = rig(site(overrides), fakeStore(persistedText()));
    const report = await holder.start();
    expect(report.persisted).toBe(PUBLISHED_AT);
    expect(report.fetched.kind).toBe('kept');
    expect(holder.current()?.version).toBe(PUBLISHED_AT);
    expect(store.saved).toEqual([]);
  });

  it('keeps the current set when weights.json does not arrive at all', async () => {
    const http = site();
    const send = http.send.bind(http);
    const failing: HttpPort = {
      send: (request) => (request.url === urlOf('weights') ? Promise.reject(new Error('reset')) : send(request)),
    };
    const { holder } = rig(failing, fakeStore(persistedText()));
    expect(await fetchedOf(holder)).toEqual({ kind: 'kept', reason: 'weights.json did not arrive' });
    expect(holder.current()?.set.weights).toBeDefined();
  });

  it.each([
    ['answers 404', status(404)],
    ['is invalid', ok({ schemaVersion: '7.0.0' })],
  ])('swaps the rest in when weights.json %s, and records the Weights File absent', async (_label, weights) => {
    const { holder, store } = rig(site({ weights }), fakeStore(persistedText()));
    expect(await fetchedOf(holder)).toEqual({ kind: 'swapped', version: NEW_VERSION, weights: 'absent' });
    expect(holder.current()?.set.weights).toBeUndefined();
    expect(savedArtifactKeys(store.saved[0])).not.toContain('weights');
  });

  it('keeps the persisted set when the network is down', async () => {
    const down: HttpPort = { send: () => Promise.reject(new Error('ENOTFOUND')) };
    const { holder } = rig(down, fakeStore(persistedText()));
    const report = await holder.start();
    expect(report).toMatchObject({ persisted: PUBLISHED_AT, fetched: { kind: 'kept', reason: 'dataset.json did not arrive' } });
    expect(Object.values(report.artifacts)).toEqual(ARTIFACT_KEYS.map(() => 'failed'));
    expect(holder.current()?.version).toBe(PUBLISHED_AT);
  });

  it('keeps the current set when the index builder throws on the fetched set', async () => {
    const { holder, store } = rig(site(), fakeStore(persistedText()), failOnNewSet);
    expect(await fetchedOf(holder)).toEqual({ kind: 'kept', reason: 'index failed' });
    expect(holder.current()?.version).toBe(PUBLISHED_AT);
    expect(store.saved).toEqual([]);
  });

  it('keeps the swap when the save fails', async () => {
    const store: LocalDataStorePort = { load: () => Promise.resolve(undefined), save: () => Promise.reject(new Error('disk full')) };
    const { holder } = rig(site(), store);
    expect(await fetchedOf(holder)).toMatchObject({ kind: 'swapped' });
    expect(holder.current()?.version).toBe(NEW_VERSION);
  });
});

describe('the persisted set (E02-REQ-16)', () => {
  it('is loaded before the fetch, through the same validation', async () => {
    const { promise, resolve } = Promise.withResolvers<HttpResponse>();
    const pending: HttpPort = { send: () => promise };
    const { holder, builder } = rig(pending, fakeStore(persistedText()));
    void holder.start();
    await vi.waitFor(() => {
      expect(holder.current()?.version).toBe(PUBLISHED_AT);
    });
    expect(holder.current()?.fetchedAt).toBe('2026-12-06T22:00:00.000Z');
    expect(builder).toHaveBeenCalledTimes(1);
    resolve(status(500));
  });

  it.each([
    ['bad JSON', '{"fetchedAt":'],
    ['no fetch time', JSON.stringify({ artifacts: validBodies() })],
    ['an old major', JSON.stringify({ fetchedAt: '2026-12-06T22:00:00.000Z', artifacts: { ...validBodies(), dataset: { ...validBodies().dataset as object, schemaVersion: '0.9.0' } } })],
  ])('gives no Local Data when it holds %s, and the fetch still runs', async (_label, text) => {
    const http = site();
    const { holder } = rig(http, fakeStore(text));
    const report = await holder.start();
    expect(report.persisted).toBeUndefined();
    expect(report.fetched.kind).toBe('swapped');
    expect(http.requests).toHaveLength(6);
  });

  it('gives no Local Data when the store fails to load, and the fetch still runs', async () => {
    const store: LocalDataStorePort = { load: () => Promise.reject(new Error('EACCES')), save: () => Promise.resolve() };
    const { holder } = rig(site(), store);
    expect(await holder.start()).toMatchObject({ persisted: undefined, fetched: { kind: 'swapped' } });
  });
});

describe('a first start with no persisted set (E02-REQ-16)', () => {
  it.each([
    ['rejects', (): Promise<HttpResponse> => Promise.reject(new Error('reset'))],
    ['answers 503', (): Promise<HttpResponse> => Promise.resolve(status(503))],
  ])('swaps the five required artifacts in when weights.json %s, with the Weights File absent', async (_label, weights) => {
    const http = site();
    const send = http.send.bind(http);
    const failing: HttpPort = { send: (request) => (request.url === urlOf('weights') ? weights() : send(request)) };
    const { holder, store } = rig(failing, fakeStore());
    expect(await fetchedOf(holder)).toEqual({ kind: 'swapped', version: NEW_VERSION, weights: 'absent' });
    expect(holder.current()?.set.weights).toBeUndefined();
    expect(savedArtifactKeys(store.saved[0])).not.toContain('weights');
  });

  it('still keeps no set when a required artifact does not arrive', async () => {
    const { holder } = rig(site({ dataset: status(503) }), fakeStore());
    expect(await fetchedOf(holder)).toEqual({ kind: 'kept', reason: 'dataset.json did not arrive' });
    expect(holder.current()).toBeUndefined();
  });
});
