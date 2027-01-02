import { Buffer } from 'node:buffer';

import { createFakeClockPort } from '@poe/contracts';
import type { HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { createTradeGovernor } from '../client.ts';
import { DATA_LANE, FETCH_LANE, SEARCH_LANE } from '../endpoints.ts';
import { createSessionAuth, SESSION_COOKIE_ENV_VAR } from '../session-auth.ts';
import { BODY, CONTACT, createProbeHarness, DATA_URL, FETCH_URL, NOW, recordingWait, response, SEARCH_URL } from './test-support.ts';
import type { ProbeOptions } from './test-support.ts';

const CLEAR = {
  'x-rate-limit-policy': 'trade-search-request-limit',
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '5:10:60',
  'x-rate-limit-ip-state': '1:10:0',
};
/** A second rule: a live cookie; names illustrative. */
const LIVE = {
  ...CLEAR,
  'x-rate-limit-rules': 'Ip,Account',
  'x-rate-limit-account': '10:10:60',
  'x-rate-limit-account-state': '1:10:0',
};
const EDGE = { server: 'cloudflare', 'cf-ray': '8f1e2d3c4b5a6978-FRA', 'content-type': 'text/html' };
const COOKIE_VALUE = 'failure-value-T8mKq3ZxW5vRb7NcJ2hYd9GfS4aE1pLu';
const PREFIX = 'sync: the trade API gave no usable answer:';
const LOGIN_PREFIX = 'sync: the login check is still open:';
const PAD = 'x'.repeat(150);
/** The 160-character cut falls inside the cookie, in the body and in a header. */
const ECHO = response(503, { ...EDGE, 'cf-ray': `${PAD}${COOKIE_VALUE}`, 'set-cookie': COOKIE_VALUE }, `${PAD}${COOKIE_VALUE} <html>`);
const ECHO_EVIDENCE =
  `status=503 policy=- rules=- cf-ray=${PAD}[redacted] server=cloudflare cf-mitigated=- content-type=text/html ` +
  `body="${PAD}[redacted]"`;
/** What the runbook searches the journal for (`ops/pi/README.md`). */
const RUNBOOK_SEARCHES =
  /login check is still open|(?:un)?authenticated|hold-off reason|a failed login|waiting until|deferred until|pause .*(?:failed|not saved)|, 1 completed|pnpm sync/;

const harness = (options: ProbeOptions = {}) =>
  createProbeHarness(
    {
      clear: CLEAR,
      live: LIVE,
      holderFor: (onSettle, value) => createSessionAuth({ [SESSION_COOKIE_ENV_VAR]: value ?? COOKIE_VALUE }, { onSettle }),
    },
    options,
  );

/** One request of a governor without a login, as `sync` runs when no cookie is set. */
async function logged(answer: () => Promise<HttpResponse>, leg: 'search' | 'fetch' = 'search') {
  const logs: string[] = [];
  const port = { send: answer };
  const { clients } = createTradeGovernor({
    http: { pricing: port },
    clock: createFakeClockPort(NOW),
    wait: recordingWait().wait,
    userAgent: CONTACT,
    log: (line) => {
      logs.push(line);
    },
  });
  const [result] = await Promise.allSettled([
    clients.pricing.send(
      leg === 'search'
        ? { method: 'POST', url: SEARCH_URL, body: BODY, lane: SEARCH_LANE, cookieEligible: true }
        : { method: 'GET', url: FETCH_URL, lane: FETCH_LANE, cookieEligible: true },
    ),
  ]);
  return { logs, result };
}

const answers = (status: number, headers: Readonly<Record<string, string>>, body: string) => () =>
  Promise.resolve(response(status, headers, body));
const fails = (error: unknown) => () => Promise.reject(error);
const timeout = new DOMException(`timed out ${SEARCH_URL}`, 'TimeoutError');
const reset = new TypeError('fetch failed', { cause: Object.assign(new Error(`read ${SEARCH_URL}`), { code: 'ECONNRESET' }) });

describe('one line for each failed answer and each missing answer', () => {
  const EDGE_FIELDS = 'cf-ray=8f1e2d3c4b5a6978-FRA server=cloudflare';
  const KINDS = [
    ['a 503', answers(503, EDGE, 'upstream  down'), `status=503 policy=- rules=- ${EDGE_FIELDS} cf-mitigated=- content-type=text/html body="upstream down"`],
    ['a 405', answers(405, EDGE, '<html>Not Allowed</html>'), `status=405 policy=- rules=- ${EDGE_FIELDS} cf-mitigated=- content-type=text/html body="<html>Not Allowed</html>"`],
    ['a challenge without a cookie', answers(403, { ...EDGE, 'cf-mitigated': 'challenge' }, 'wait'), `status=403 policy=- rules=- ${EDGE_FIELDS} cf-mitigated=challenge content-type=text/html body="wait"`],
    ['a timeout', fails(timeout), 'error=TimeoutError'],
    ['a network failure', fails(reset), 'error=TypeError code=ECONNRESET'],
  ] as const;

  it.each(KINDS)('%s', async (_label, answer, evidence) => {
    const search = await logged(answer);
    const fetch = await logged(answer, 'fetch');

    expect(search.logs).toEqual([`${PREFIX} leg=search ${evidence}`]);
    expect(fetch.logs).toEqual([`${PREFIX} leg=fetch ${evidence}`]);
    expect(search.logs.join('\n')).not.toMatch(RUNBOOK_SEARCHES);
  });

  it('the league check, which never carries the cookie: its lane is the leg, and an echo is redacted', async () => {
    const h = harness();
    const { clients } = createTradeGovernor({
      http: { league: { send: answers(ECHO.status, ECHO.headers, ECHO.body) } },
      clock: createFakeClockPort(NOW),
      wait: recordingWait().wait,
      userAgent: CONTACT,
      log: (line) => {
        h.logs.push(line);
      },
      auth: { holder: h.holder, probe: h.probe },
    });

    await clients.league.send({ method: 'GET', url: DATA_URL, lane: DATA_LANE });

    expect(h.logs).toEqual([`${PREFIX} leg=trade-data-get ${ECHO_EVIDENCE}`]);
  });

  it('the five kinds give five different lines', async () => {
    const all = await Promise.all(KINDS.map(([, answer]) => logged(answer)));

    expect(new Set(all.flatMap(({ logs }) => logs)).size).toBe(KINDS.length);
  });

  it.each([
    ['a 300, above the 2xx', 300, 1],
    ['a 299, the last 2xx', 299, 0],
    ['a 200', 200, 0],
  ])('%s', async (_label, status, count) => {
    const { logs } = await logged(answers(status, CLEAR, '{}'));

    expect(logs).toHaveLength(count);
  });

  it('a 429 keeps its own line, and gets no second one', async () => {
    const { logs } = await logged(answers(429, { ...CLEAR, 'retry-after': '30' }, ''));

    expect(logs).toEqual([expect.stringContaining('sync: the trade API answered 429')]);
  });

  it.each([
    ['no cause', new TypeError('fetch failed')],
    ['a code that is no system code', new TypeError('fetch failed', { cause: { code: 'see https://trade.test' } })],
    ['a numeric code', new TypeError('fetch failed', { cause: { code: 23 } })],
  ])('a network failure with %s: the error name alone', async (_label, error) => {
    const { logs } = await logged(fails(error));

    expect(logs).toEqual([`${PREFIX} leg=search error=TypeError`]);
  });

  it('a rejection with no error names its type, and the caller gets the same value', async () => {
    const { logs, result } = await logged(fails('down'));

    expect(logs).toEqual([`${PREFIX} leg=search error=string`]);
    expect(result).toEqual({ status: 'rejected', reason: 'down' });
  });
});

describe('the cookie never reaches the line', () => {
  it.each(['search', 'fetch'] as const)('a cookie across the cut, on a %s after a live login', async (leg) => {
    const h = harness({ cookieAnswer: () => structuredClone(ECHO) });
    await h.search();

    const result = await h[leg]();

    expect(h.logs).toEqual([`${PREFIX} leg=${leg} ${ECHO_EVIDENCE}`]);
    expect(h.logs.join('\n')).not.toContain(COOKIE_VALUE.slice(0, 8));
    // The line works on a copy: the caller gets the answer as it came.
    expect(result).toMatchObject({ kind: 'response', response: ECHO });
  });

  const UPPER = COOKIE_VALUE.toUpperCase();
  const ESCAPED = COOKIE_VALUE.replaceAll(/.{4}/g, String.raw`$&\n`);
  const WRAPPED_BASE64 = Buffer.from(COOKIE_VALUE).toString('base64').replaceAll(/.{20}/g, '$&\n');

  it.each([
    ['that the server cut', `<html>POESESSID=${COOKIE_VALUE.slice(0, 20)}`],
    ['that the server cut after 3 characters', `<html>POESESSID=${COOKIE_VALUE.slice(0, 3)}`],
    ['without its name, that the server cut', `<html>${COOKIE_VALUE.slice(14, 22)}`],
    ['in a cut JSON body', `{"error":{"message":"Cookie: POESESSID=${COOKIE_VALUE.slice(0, 28)}`],
    ['on two lines', `<html>${COOKIE_VALUE.slice(0, 12)}\n ${COOKIE_VALUE.slice(12)}`],
    ['on lines of 6 characters', `<html>${COOKIE_VALUE.replaceAll(/.{6}/g, '$&\n')}`],
    ['in upper case', `<html>${UPPER}`],
    ['with a mark after each 4 characters', `<html>${COOKIE_VALUE.replaceAll(/.{4}/g, '$&|')}`],
    ['with an escaped line break after each 4 characters', `<html>${ESCAPED}`],
    ['as a JSON field, that the server cut', `{"POESESSID":"${COOKIE_VALUE.slice(0, 3)}`],
    ['encoded two times, that the server cut', `<html>POESESSID%253D${COOKIE_VALUE.slice(0, 3)}`],
    ['in base64 on many lines', `<html>${WRAPPED_BASE64}`],
    ['beyond the cut of sync', `${'pad '.repeat(60)}${UPPER}`],
  ])('an echo %s: the text is withheld, in the body and in a header', async (_label, echo) => {
    const answer = response(503, { server: 'cloudflare', 'cf-ray': echo }, echo);
    const evidence = 'status=503 policy=- rules=- cf-ray=[withheld] server=cloudflare cf-mitigated=- content-type=- body="[withheld]"';
    const login = harness({ probe: answer });
    await login.search();
    const h = harness({ cookieAnswer: () => answer });
    await h.search();
    await h.search();
    await h.fetch();

    expect(login.logs).toEqual([`${LOGIN_PREFIX} leg=probe ${evidence}`]);
    expect(h.logs).toEqual([`${PREFIX} leg=search ${evidence}`, `${PREFIX} leg=fetch ${evidence}`]);
  });

  it('a whole JSON refusal that names the cookie keeps its error code, and shows nothing else', async () => {
    const body = JSON.stringify({ error: { code: 8, message: `bad POESESSID=${COOKIE_VALUE.slice(0, 20)}` } });
    const h = harness({ probe: response(400, {}, body) });

    await h.search();

    expect(h.logs).toEqual([
      `${LOGIN_PREFIX} leg=probe status=400 policy=- rules=- cf-ray=- server=- cf-mitigated=- content-type=- error-code=8`,
    ]);
  });

  it('a whole JSON refusal that echoes a quoted cookie value is still JSON after the redaction', async () => {
    const quoted = `"${COOKIE_VALUE}"`;
    const body = `{"error":{"code":3,"a":${quoted},"b":"${COOKIE_VALUE.toUpperCase()}"}}`;
    const h = harness({ value: quoted, probe: response(400, {}, body) });

    await h.search();

    expect(h.logs).toEqual([expect.stringMatching(/content-type=- error-code=3$/)]);
  });

  it('a piece of 7 characters with no name before it is no finding', async () => {
    const h = harness({ cookieAnswer: () => response(503, {}, `<html>${COOKIE_VALUE.slice(14, 21)}!`) });
    await h.search();
    await h.search();

    expect(h.logs).toEqual([expect.stringContaining('body="<html>')]);
  });

  it('a cause code that is the cookie in upper case is withheld', async () => {
    const error = new TypeError('fetch failed', { cause: { code: 'ABCDEF0123456789ABCDEF' } });
    const holder = createSessionAuth({ [SESSION_COOKIE_ENV_VAR]: 'abcdef0123456789abcdef' });
    const logs: string[] = [];
    const port = { send: fails(error) };
    const { clients } = createTradeGovernor({
      http: { league: port },
      clock: createFakeClockPort(NOW),
      wait: recordingWait().wait,
      userAgent: CONTACT,
      log: (line) => {
        logs.push(line);
      },
      auth: { holder, probe: port },
    });

    await expect(clients.league.send({ method: 'GET', url: DATA_URL, lane: DATA_LANE })).rejects.toBe(error);

    expect(logs).toEqual([`${PREFIX} leg=trade-data-get [withheld]`]);
  });

  it('a cookie across the cut, on a login search: the present line, and no second one', async () => {
    const h = harness({ probe: ECHO });

    await h.search();

    expect(h.logs).toEqual([`${LOGIN_PREFIX} leg=probe ${ECHO_EVIDENCE}`]);
    expect(h.logs.join('\n')).not.toContain(COOKIE_VALUE.slice(0, 8));
  });

  it('a request without the cookie, after the login ended: an echo is still redacted', async () => {
    const h = harness({ probe: response(200, CLEAR), plain: ECHO });
    await h.search();

    await h.search();

    expect(h.sent.at(-1)?.cookie).toBeUndefined();
    expect(h.logs).toEqual([`${PREFIX} leg=search ${ECHO_EVIDENCE}`]);
  });

  it('a login search with no answer: the present line, and no second one', async () => {
    const h = harness({ probe: fails(timeout) });

    await expect(h.search()).rejects.toBe(timeout);

    expect(h.logs).toEqual([`${LOGIN_PREFIX} leg=probe error=TimeoutError`]);
  });

  it('a 403 that ends the login has the outcome line only', async () => {
    const h = harness({ cookieAnswer: () => response(403, EDGE, 'no') });
    await h.search();

    await h.fetch();

    expect(h.lines).toHaveLength(2);
    expect(h.logs).toEqual([]);
  });

  it('an error name that is the cookie in upper case is withheld, on a login search too', async () => {
    const named = new DOMException('x', COOKIE_VALUE.toUpperCase());
    const h = harness({ probe: fails(named) });

    await expect(h.search()).rejects.toBe(named);

    expect(h.logs).toEqual([`${LOGIN_PREFIX} leg=probe [withheld]`]);
  });

  it.each([
    ['the policy', { 'x-rate-limit-policy': COOKIE_VALUE.toUpperCase() }],
    ['a header that the server cut', { 'x-rate-limit-note': `POESESSID=${COOKIE_VALUE.slice(0, 20)}` }],
  ])('a 429 with the cookie in %s: its line keeps the time and the lane only', async (_label, headers) => {
    const h = harness({ probe: response(429, { ...headers, 'retry-after': '30' }, '') });

    await h.search();

    expect(h.logs).toEqual([`sync: the trade API answered 429 at ${NOW} on lane ${SEARCH_LANE} [withheld]`]);
  });

  it('an error name that holds the cookie is redacted', async () => {
    const named = new DOMException('x', `Bad ${COOKIE_VALUE}`);
    const h = harness({
      cookieAnswer: () => {
        throw named;
      },
    });
    await h.search();

    await expect(h.search()).rejects.toBe(named);

    expect(h.logs).toEqual([`${PREFIX} leg=search error=Bad [redacted]`]);
  });
});
