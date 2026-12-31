import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '../../test/setup.ts';
import { tripleOf } from './candidates.ts';
import { answer, bodyFor, fakePorts, NOW, SMALL_ARCHETYPE } from './fixture.ts';
import { type Ask, createAsker, QUESTIONS } from './questions.ts';
import { createService, describeThrown, fetchPort, type HttpAnswer, type HttpRequest, MAX_ATTEMPTS, retryWaitMs, SERVICE_URL } from './service-client.ts';

const KEY = 'sentinel-key';
const triple = tripleOf('Ruby', ['explicit.stat_1', 'explicit.stat_2', 'explicit.stat_3']);
const ask: Ask = createAsker({ archetypes: [SMALL_ARCHETYPE], textOf: (statId) => statId, texts: QUESTIONS })(triple);

async function run(respond?: (request: HttpRequest, count: number) => HttpAnswer) {
  const { ports, requests, waits } = fakePorts(respond);
  const service = createService(KEY, { ...ports, notify: () => {} });
  const result = await service.ask([ask]);
  return { result, requests, waits, spent: service.spent() };
}

const withAnswer = (key: string, value: unknown) => (request: HttpRequest) => {
  const body = bodyFor(request);
  return answer({ ...body, answers: { ...body.answers, [key]: value } });
};

class UnsafeNameError extends Error {
  override readonly name = 'a secret name';
}

describe('createService', () => {
  it('sends the request of AD-52 and reads the two scores', async () => {
    const { result, requests, spent } = await run();
    expect(requests).toEqual([
      {
        url: 'https://api.typesafe.ai/v1/systemone',
        method: 'POST',
        headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'jev-1.16.0', state: ask.state, questions: ask.questions }),
      },
    ]);
    expect(result).toEqual({ ok: true, value: { scores: new Map([[triple.key, { no_clash: 0.99, single_build_synergy: 0.98 }]]), problem: undefined } });
    expect(spent).toEqual({ requests: 1, inputTokens: 10 });
  });

  it('waits as Retry-After states, once, then succeeds', async () => {
    const { result, requests, waits } = await run((request, count) => (count === 1 ? answer({}, 429, '7') : answer(bodyFor(request))));
    expect(result.ok).toBe(true);
    expect(requests).toHaveLength(2);
    expect(waits).toEqual([7000]);
  });

  it('stops after five attempts at 503, with waits that double up to 15 s', async () => {
    const { result, requests, waits, spent } = await run(() => answer({}, 503));
    expect(result).toEqual({ ok: false, error: 'the service answered HTTP 503 on attempt 5' });
    expect(requests).toHaveLength(MAX_ATTEMPTS);
    expect(waits).toEqual([2000, 4000, 8000, 15_000]);
    expect(spent.requests).toBe(5);
  });

  it.each([400, 401, 422, 307, 404])('never retries HTTP %d', async (status) => {
    const { result, requests, waits } = await run(() => answer({ detail: KEY }, status));
    expect(result).toEqual({ ok: false, error: `the service answered HTTP ${String(status)} on attempt 1` });
    expect(requests).toHaveLength(1);
    expect(waits).toEqual([]);
  });

  it('never retries a thrown error, and does not quote it', async () => {
    const { result, requests } = await run(() => {
      throw new TypeError(`bad header Bearer ${KEY}`, { cause: Object.assign(new Error(KEY), { code: 'ECONNRESET' }) });
    });
    expect(result).toEqual({ ok: false, error: 'the request failed: TypeError ECONNRESET' });
    expect(requests).toHaveLength(1);
  });

  const noClash = `${triple.key}__no_clash`;
  const synergy = `${triple.key}__single_build_synergy`;

  it.each([
    ['above 1', withAnswer(noClash, { type: 'noul', noul: 1.2 }), `the answer to ${noClash} is malformed`],
    ['below 0', withAnswer(synergy, { type: 'noul', noul: -0.1 }), `the answer to ${synergy} is malformed`],
    ['of another type', withAnswer(synergy, { type: 'score', noul: 0.5 }), `the answer to ${synergy} is malformed`],
    ['that is text', withAnswer(noClash, { type: 'noul', noul: '0.9' }), `the answer to ${noClash} is malformed`],
    ['that is absent', (request: HttpRequest) => answer({ ...bodyFor(request), answers: {} }), `the answer to ${noClash} is missing`],
  ])('gives no scores for an answer %s, and names it', async (_name, respond, problem) => {
    const { result, requests } = await run(respond);
    expect(result).toEqual({ ok: true, value: { scores: new Map(), problem } });
    expect(requests).toHaveLength(1);
  });

  it('refuses a response without usage', async () => {
    const { result } = await run((request) => answer({ ...bodyFor(request), usage: undefined }));
    expect(result).toEqual({ ok: false, error: 'the answer does not have the response format of AD-52' });
  });

  it.each([
    [{ code: 'max_tokens_exceeded', message: KEY }, ' (max_tokens_exceeded: the request is too large)'],
    [`max_tokens_exceeded: ${KEY}`, ' (max_tokens_exceeded: the request is too large)'],
    [{ code: 'another_code', message: KEY }, ''],
  ])('names the documented code of HTTP 400 and quotes nothing else, for %j', async (detail, words) => {
    const { result } = await run(() => answer({ detail }, 400));
    expect(result).toEqual({ ok: false, error: `the service answered HTTP 400 on attempt 1${words}` });
  });

  it('reports HTTP 400 with an unreadable body', async () => {
    const { result } = await run(() => ({ status: 400, retryAfter: undefined, json: () => Promise.reject(new SyntaxError(KEY)) }));
    expect(result).toEqual({ ok: false, error: 'the service answered HTTP 400 on attempt 1' });
  });

  it('refuses a body that is not JSON, without quoting it', async () => {
    const { result } = await run(() => ({ status: 200, retryAfter: undefined, json: () => Promise.reject(new SyntaxError(KEY)) }));
    expect(result).toEqual({ ok: false, error: 'the answer cannot be read: SyntaxError' });
  });

  it.each([500, 502, 504, 529])('retries HTTP %d', async (status) => {
    const { result, requests, waits } = await run((request, count) => (count === 1 ? answer({}, status) : answer(bodyFor(request))));
    expect(result.ok).toBe(true);
    expect(requests).toHaveLength(2);
    expect(waits).toEqual([2000]);
  });

  it.each([
    ['jev-2', 'jev-2'],
    [`x-${KEY}`, 'another model'],
    ['a long sentence', 'another model'],
  ])('refuses the answers of the model %s', async (model, named) => {
    const { result } = await run((request) => answer({ ...bodyFor(request), model }));
    expect(result).toEqual({ ok: false, error: `the service answered with ${named}, not with jev-1.16.0` });
  });
});

describe('retryWaitMs', () => {
  it.each([
    ['30', 30_000],
    ['0', 0],
    ['Thu, 31 Dec 2026 12:01:00 GMT', 60_000],
    ['Thu, 31 Dec 2026 11:00:00 GMT', 0],
    ['99999999999', 2_147_483_647],
    ['-5', 2000],
    ['soon', 2000],
    ['', 2000],
    [undefined, 2000],
  ])('reads Retry-After %s as %d ms', (retryAfter, expected) => {
    expect(retryWaitMs(1, retryAfter, NOW)).toBe(expected);
  });
});

describe('describeThrown', () => {
  it('names an error that is not an Error, or has an unsafe name, without its text', () => {
    expect(describeThrown('secret')).toBe('unknown error');
    expect(describeThrown(new UnsafeNameError('secret'))).toBe('unknown error');
    expect(describeThrown(Object.assign(new Error('secret'), { code: 'EACCES' }))).toBe('Error EACCES');
  });
});

describe('fetchPort', () => {
  const request: HttpRequest = { url: SERVICE_URL, method: 'POST', headers: { Authorization: 'Bearer x' }, body: '{"a":1}' };

  it('sends the request and gives status, Retry-After and body', async () => {
    let seen: unknown;
    server.use(
      http.post(SERVICE_URL, async ({ request: received }) => {
        seen = { authorization: received.headers.get('authorization'), body: await received.json() };
        return HttpResponse.json({ b: 2 }, { status: 429, headers: { 'Retry-After': '3' } });
      }),
    );
    const received = await fetchPort(request);
    expect(seen).toEqual({ authorization: 'Bearer x', body: { a: 1 } });
    expect(received).toMatchObject({ status: 429, retryAfter: '3' });
    expect(await received.json()).toEqual({ b: 2 });
  });

  it('does not follow a redirect with the key', async () => {
    server.use(http.post(SERVICE_URL, () => HttpResponse.json({}, { status: 307, headers: { Location: 'https://example.com/' } })));
    expect(await fetchPort(request)).toMatchObject({ status: 307 });
  });
});
