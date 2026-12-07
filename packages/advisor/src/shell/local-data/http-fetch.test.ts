import { expect, it, vi } from 'vitest';

import { createHttpFetch } from './http-fetch.ts';

it('returns a non-2xx status as a value, with lower-case header names', async () => {
  const seen: string[] = [];
  const http = createHttpFetch((url, init) => {
    seen.push(`${init.method ?? ''} ${url}`);
    return Promise.resolve(new Response('missing', { status: 404, headers: { 'Content-Type': 'text/plain' } }));
  });
  const response = await http.send({ method: 'GET', url: 'https://pages.test/dataset.json', headers: {} });
  expect(response).toEqual({ status: 404, headers: { 'content-type': 'text/plain' }, body: 'missing' });
  expect(seen).toEqual(['GET https://pages.test/dataset.json']);
});

it('rejects when the request does not arrive', async () => {
  const http = createHttpFetch(() => Promise.reject(new TypeError('fetch failed')));
  await expect(http.send({ method: 'GET', url: 'https://pages.test/dataset.json', headers: {} })).rejects.toThrow('fetch failed');
});

/** How `promise` settles, without leaving a rejection unhandled while the timers run. */
async function settle(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    return error instanceof Error ? error.message : 'rejected';
  }
}

it('rejects a request that hangs past 30 s', async () => {
  vi.useFakeTimers();
  try {
    const http = createHttpFetch(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    );
    const sent = http.send({ method: 'GET', url: 'https://pages.test/dataset.json', headers: {} });
    const outcome = settle(sent);
    await vi.advanceTimersByTimeAsync(30_001);
    expect(await outcome).toBe('aborted');
  } finally {
    vi.useRealTimers();
  }
});
