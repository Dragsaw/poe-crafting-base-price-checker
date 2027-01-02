import { Buffer } from 'node:buffer';

import { createFakeHttpPort } from '@poe/contracts';
import type { HttpPort, HttpRequest } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { withEvidence } from '../test-support/outcome-line.ts';

import { AUTH_STATUS_PATH } from '../auth-status/status-file.ts';
import { TRADE_LEAGUES_URL, tradeFetchUrl, tradeSearchUrl } from '../trade/endpoints.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { USER_AGENT_ENV_VAR } from '../trade/user-agent.ts';
import type { Captured } from './test-support.ts';
import { CANARY, CONTACT, LEAGUE, LEAGUES_BODY, capturing, leaksIn, runBatch, runSession } from './test-support.ts';

const ENV = { [USER_AGENT_ENV_VAR]: CONTACT, [SESSION_COOKIE_ENV_VAR]: CANARY };

/** An error answer of Cloudflare, by default a 403, a challenge or not, that quotes the cookie in its body, across the snippet cut, and in its headers. */
function echoing(cookie: string, isChallenge: boolean, status = 403) {
  return {
    status,
    headers: {
      server: 'cloudflare',
      ...(isChallenge && { 'cf-mitigated': 'challenge' }),
      'cf-ray': `ray-${CANARY}`,
      'content-type': `text/html; note=${Buffer.from(cookie).toString('base64')}`,
      'set-cookie': cookie,
      'x-echo': encodeURIComponent(cookie),
    },
    // 135 characters before `POESESSID=`, so the 160-character cut falls inside the canary.
    body: `<!DOCTYPE html>${' pad'.repeat(30)} ${cookie} ${encodeURIComponent(cookie)} ${Buffer.from(cookie).toString('base64')}`,
  };
}

async function scanned(captured: Captured, lines: readonly string[]): Promise<string> {
  return [...lines, ...captured.texts, ...(await captured.files())].join('\n');
}

describe('E5: the evidence of an outcome line never carries the cookie', () => {
  const RESULTS = ['r1'];
  const SEARCHED = JSON.stringify({ id: 'S1', complexity: 1, result: RESULTS, total: RESULTS.length });
  const SEARCH_HEADERS = {
    'x-rate-limit-policy': 'trade-search-request-limit',
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '30:300:60',
    'x-rate-limit-ip-state': '1:300:0',
  };
  /** A second rule: a live cookie; names illustrative. */
  const LIVE_HEADERS = {
    ...SEARCH_HEADERS,
    'x-rate-limit-rules': 'Ip,Account',
    'x-rate-limit-account': '60:300:60',
    'x-rate-limit-account-state': '1:300:0',
  };

  /** The echo answers the first search with a challenge, or the cookie fetch after a live login; `failed-fetch` is a 503. */
  function echoingHttp(target: 'probe' | 'fetch' | 'challenged-fetch' | 'failed-fetch'): HttpPort {
    let isProbed = false;
    const fetchStatus = target === 'failed-fetch' ? 503 : 403;
    const fake = createFakeHttpPort({
      [`GET ${TRADE_LEAGUES_URL}`]: { status: 200, headers: {}, body: LEAGUES_BODY },
      [`POST ${tradeSearchUrl(LEAGUE)}`]: { status: 200, headers: SEARCH_HEADERS, body: SEARCHED },
      [`GET ${tradeFetchUrl(RESULTS, 'S1')}`]: { status: 200, headers: SEARCH_HEADERS, body: '{"result":[]}' },
    });
    return {
      send: (request: HttpRequest) => {
        const cookie = request.headers['cookie'];
        if (cookie === undefined) {
          return fake.send(request);
        }
        const isProbe = request.method === 'POST' && !isProbed;
        isProbed = true;
        if (isProbe) {
          return Promise.resolve(target === 'probe' ? echoing(cookie, true) : { status: 200, headers: LIVE_HEADERS, body: SEARCHED });
        }
        return request.method === 'GET' ? Promise.resolve(echoing(cookie, target === 'challenged-fetch', fetchStatus)) : fake.send(request);
      },
    };
  }

  async function statusOf(captured: Captured): Promise<Record<string, unknown>> {
    const text = await captured.fs.readTextFile(AUTH_STATUS_PATH);
    return JSON.parse(text ?? 'null') as Record<string, unknown>;
  }

  it.each([
    ['pnpm sync:batch', runBatch],
    ['pnpm sync', runSession],
  ] as const)('%s: a cookie-echoing Cloudflare 403 on the fetch leaves no trace in the line or the status file', async (command, run) => {
    const captured = capturing();

    const { code, lines } = await run(captured, echoingHttp('fetch'), ENV);

    expect(code).toBe(0);
    const expired = lines.find((line) => line.startsWith(`${command}: unauthenticated (expired)`));
    expect(expired).toEqual(withEvidence(`${command}: unauthenticated (expired)`));
    expect(expired).toContain('leg=fetch status=403 policy=- rules=- cf-ray=ray-[redacted] server=cloudflare cf-mitigated=-');
    expect(expired).toContain('body="<!DOCTYPE html> pad');
    const status = await statusOf(captured);
    expect(status).toMatchObject({ command, outcome: 'expired' });
    expect(`${command}: ${String(status['line'])}`).toBe(expired);
    expect(leaksIn(await scanned(captured, lines))).toEqual([]);
  });

  it.each([
    ['pnpm sync:batch', 'probe', 'probe', runBatch],
    ['pnpm sync', 'probe', 'probe', runSession],
    ['pnpm sync:batch', 'fetch', 'challenged-fetch', runBatch],
    ['pnpm sync', 'fetch', 'challenged-fetch', runSession],
  ] as const)('%s: a cookie-echoing challenge on the %s leaves no trace in the line or a file', async (_command, leg, target, run) => {
    const captured = capturing();

    const { code, lines } = await run(captured, echoingHttp(target), ENV);

    expect(code).toBe(0);
    const noted = lines.find((line) => line.startsWith(`sync: the login check is still open: leg=${leg} status=403`));
    expect(noted).toContain('cf-ray=ray-[redacted]');
    expect(leaksIn(await scanned(captured, lines))).toEqual([]);
  });

  it.each([
    ['pnpm sync:batch', runBatch],
    ['pnpm sync', runSession],
  ] as const)('%s: a cookie-echoing 503 on the fetch leaves no trace in its line or a file', async (_command, run) => {
    const captured = capturing();

    const { lines } = await run(captured, echoingHttp('failed-fetch'), ENV);

    const noted = lines.find((line) => line.startsWith('sync: the trade API gave no usable answer: leg=fetch status=503'));
    expect(noted).toContain('cf-ray=ray-[redacted]');
    expect(noted).toContain('body="<!DOCTYPE html> pad');
    expect(leaksIn(await scanned(captured, lines))).toEqual([]);
  });

  it.each([
    ['rejects', () => Promise.reject(new Error('disk full'))],
    [
      'throws',
      () => {
        throw new Error('disk full');
      },
    ],
  ] as const)('a status write that %s changes neither the lines nor the exit code', async (_label, failingWrite) => {
    const reference = await runBatch(capturing(), echoingHttp('fetch'), ENV);
    const captured = capturing();
    const failing: Captured = {
      ...captured,
      fs: {
        ...captured.fs,
        writeTextFile: (path, contents) =>
          path === AUTH_STATUS_PATH ? failingWrite() : captured.fs.writeTextFile(path, contents),
      },
    };

    const { code, lines } = await runBatch(failing, echoingHttp('fetch'), ENV);

    expect(code).toBe(reference.code);
    expect(lines).toEqual(reference.lines);
    expect(await captured.fs.readTextFile(AUTH_STATUS_PATH)).toBeUndefined();
  });
});
