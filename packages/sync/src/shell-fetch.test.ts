import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFetchHttpPort, REQUEST_TIMEOUT_MS } from './shell.ts';
import { rejectionOf } from './test-support/rejection-of.ts';
import { isTransportFailure } from './trade/transport-failure.ts';

// AD-8's yield-on-timeout rests on literals only the runtime produces (`TimeoutError`, undici's
// `fetch failed`), so a fake cannot pin them. `catalogue-refresh.test.ts` exempts this file.

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

// The WHATWG bad ports, which fetch refuses (https://fetch.spec.whatwg.org/#port-blocking). Draw
// again only on these: on Windows `listen(0)` hands out ports in sequence, so re-drawing every port
// up to 10080 walked thousands of them (plan-gh-208-shell-fetch-port-walk).
const BAD_PORTS: ReadonlySet<number> = new Set([
  1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95, 101, 102,
  103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179, 389, 427, 465,
  512, 513, 514, 515, 526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993,
  995, 1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668,
  6669, 6679, 6697, 10_080,
]);
const MAX_PORT_DRAWS = 20;
const servers: Server[] = [];
const sockets = new Set<Socket>();

function isFetchablePort(port: number): boolean {
  return !BAD_PORTS.has(port);
}

async function startServer(handler: Handler): Promise<{ server: Server; origin: string }> {
  const server = createServer(handler);
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  servers.push(server);
  const drawn: number[] = [];
  while (drawn.length < MAX_PORT_DRAWS) {
    /* eslint-disable no-await-in-loop -- retry: each drawn port decides whether the next listen runs */
    await new Promise<void>((listening) => {
      server.listen(0, '127.0.0.1', listening);
    });
    const { port } = server.address() as AddressInfo;
    if (isFetchablePort(port)) {
      return { server, origin: `http://127.0.0.1:${port}` };
    }
    drawn.push(port);
    await closeServer(server);
    /* eslint-enable no-await-in-loop -- end of the retry */
  }
  throw new Error(`no fetchable loopback port in ${String(MAX_PORT_DRAWS)} draws: ${drawn.join(', ')}`);
}

function closeServer(server: Server): Promise<void> {
  return new Promise((closed) => {
    if (!server.listening) {
      closed();
      return;
    }
    server.close(() => closed());
  });
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((done, fail) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => { chunks.push(chunk); });
    request.on('end', () => done(Buffer.concat(chunks).toString('utf8')));
    request.on('error', fail);
  });
}

afterEach(async () => {
  for (const socket of sockets) {
    socket.destroy();
  }
  sockets.clear();
  await Promise.all(servers.splice(0).map((server) => closeServer(server)));
});

describe('the loopback port draw', () => {
  it('keeps a low port that fetch accepts, so startServer does not walk the ephemeral range', () => {
    expect([1024, 2000, 6001, 10_079].every((port) => isFetchablePort(port))).toBe(true);
    expect([6000, 6665, 10_080].some((port) => isFetchablePort(port))).toBe(false);
  });

  it('lists only ports the runtime fetch refuses before it connects', async () => {
    const errors = await Promise.all(
      [...BAD_PORTS].map((port) => rejectionOf(fetch(`http://127.0.0.1:${String(port)}/`))),
    );

    const causes = errors.map((error) => ((error as Error).cause as Error | undefined)?.message);
    expect(causes.every((cause) => cause === 'bad port')).toBe(true);
  });
});

describe('createFetchHttpPort against a loopback server', () => {
  // undici's `Headers.forEach` already yields lower-case names, so the header
  // assertion below pins the lower-case output the port returns; it does not
  // prove the port's own `.toLowerCase()` does the work.
  it('round-trips the method, headers and body, and returns lower-case response header names', async () => {
    let received: { method?: string; headers: IncomingMessage['headers']; body: string } | undefined;
    const { origin } = await startServer((request, response) => {
      void readBody(request).then(
        (body) => {
          received = { method: request.method, headers: request.headers, body };
          response.writeHead(201, { 'X-Mixed-Case': 'Value-Kept', 'Content-Type': 'text/plain' });
          response.end('created body');
        },
        () => {
          response.destroy();
        },
      );
    });

    const result = await createFetchHttpPort().send({
      method: 'POST',
      url: `${origin}/api/trade/search`,
      headers: { 'content-type': 'application/json', 'x-request-tag': 'loopback' },
      body: '{"query":1}',
    });

    expect(received?.method).toBe('POST');
    expect(received?.headers['content-type']).toBe('application/json');
    expect(received?.headers['x-request-tag']).toBe('loopback');
    expect(received?.body).toBe('{"query":1}');

    expect(result.status).toBe(201);
    expect(result.headers['x-mixed-case']).toBe('Value-Kept');
    expect(Object.keys(result.headers).every((name) => name === name.toLowerCase())).toBe(true);
    expect(result.body).toBe('created body');
  });

  it('rejects with a TimeoutError that yields when the server never answers', async () => {
    const { origin } = await startServer(() => {
      // Accept the request and never answer.
    });

    const error = await rejectionOf(
      createFetchHttpPort({ timeoutMs: 100 }).send({ method: 'GET', url: `${origin}/hang`, headers: {} }),
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe('TimeoutError');
    expect(isTransportFailure(error)).toBe(true);
  });

  it('rejects with a TimeoutError that yields when the server sends headers and never ends the body', async () => {
    const { origin } = await startServer((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/plain' });
      response.write('partial');
      // Never end the body: the timeout must cover `response.text()` too.
    });

    const error = await rejectionOf(
      createFetchHttpPort({ timeoutMs: 100 }).send({ method: 'GET', url: `${origin}/stall`, headers: {} }),
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe('TimeoutError');
    expect(isTransportFailure(error)).toBe(true);
  });

  it('uses REQUEST_TIMEOUT_MS when called with no options', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    try {
      const { origin } = await startServer((_request, response) => {
        response.end('ok');
      });

      await createFetchHttpPort().send({ method: 'GET', url: `${origin}/default`, headers: {} });

      expect(timeout).toHaveBeenCalledWith(REQUEST_TIMEOUT_MS);
    } finally {
      timeout.mockRestore();
    }
  });

  it('rejects with TypeError("fetch failed") that yields when the connection is refused', async () => {
    const { server, origin } = await startServer(() => {
      throw new Error('a closed server receives no request');
    });
    await closeServer(server);

    const error = await rejectionOf(
      createFetchHttpPort().send({ method: 'GET', url: `${origin}/refused`, headers: {} }),
    );

    expect(error).toBeInstanceOf(TypeError);
    expect((error as TypeError).message).toBe('fetch failed');
    expect(isTransportFailure(error)).toBe(true);
  });

  it('rejects with TypeError("fetch failed") that yields when the socket is reset', async () => {
    const { origin } = await startServer((request) => {
      request.socket.destroy();
    });

    const error = await rejectionOf(
      createFetchHttpPort().send({ method: 'GET', url: `${origin}/reset`, headers: {} }),
    );

    expect(error).toBeInstanceOf(TypeError);
    expect((error as TypeError).message).toBe('fetch failed');
    expect(isTransportFailure(error)).toBe(true);
  });
});
