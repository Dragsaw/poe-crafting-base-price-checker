import type { HttpPort } from '@poe/contracts';

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** A Pages request that hangs past this ends as not arrived, so the start report still prints. */
const TIMEOUT_MS = 30_000;

/** `HttpPort` over the global `fetch`; a non-2xx status is a value. */
export function createHttpFetch(fetchImpl: FetchLike = (url, init) => fetch(url, init)): HttpPort {
  return {
    async send(request) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, TIMEOUT_MS);
      try {
        const response = await fetchImpl(request.url, {
          method: request.method,
          headers: request.headers,
          body: request.body,
          signal: controller.signal,
        });
        const headers: Record<string, string> = {};
        for (const [name, value] of response.headers) {
          headers[name.toLowerCase()] = value;
        }
        return { status: response.status, headers, body: await response.text() };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
