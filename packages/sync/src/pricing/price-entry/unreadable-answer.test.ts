import { createFakeClockPort } from '@poe/contracts';
import type { HttpRequest, HttpResponse } from '@poe/contracts';
import { expect, it } from 'vitest';

import { createTradeGovernor } from '../../trade/client.ts';
import { createSessionAuth, SESSION_COOKIE_ENV_VAR } from '../../trade/session-auth.ts';
import { ENTRY, ids, LEAGUE, listings, NOW, ok, RATES, SEARCH_ID } from '../price-entry.test-support.ts';
import { createPricingStep, UnexpectedTradeResponseError } from '../price-entry.ts';
import { itemTypesOf } from '../search-body.ts';

const COOKIE_VALUE = 'unreadable-value-T8mKq3ZxW5vRb7NcJ2hYd9GfS4aE1pLu';
const PREFIX = 'sync: the trade API gave no usable answer:';
const LIVE = { 'x-rate-limit-policy': 'search-policy', 'x-rate-limit-rules': 'Ip,Account' };
const PAD = 'x'.repeat(150);
/** The 160-character cut falls inside the cookie. */
const BLOCK_PAGE: HttpResponse = {
  status: 200,
  headers: { server: 'cloudflare', 'cf-ray': '8f1e2d3c4b5a6978-FRA', 'content-type': 'text/html' },
  body: `${PAD}${COOKIE_VALUE} <html>`,
};
const HINTS = 'cf-ray=8f1e2d3c4b5a6978-FRA server=cloudflare cf-mitigated=- content-type=text/html';
const EVIDENCE = `status=200 policy=- rules=- ${HINTS} body="${PAD}[redacted]"`;
const NO_HINTS = 'cf-ray=- server=- cf-mitigated=- content-type=-';
const SEARCH = ok({ id: SEARCH_ID, result: ids(1) }, LIVE);
const FETCH = ok(listings([[1, 'divine']]), LIVE);

interface Answers {
  readonly login?: HttpResponse;
  readonly search?: HttpResponse;
  readonly fetch?: HttpResponse;
}

/** Prices the entry two times; the first search is the login search. */
async function priced({ login = SEARCH, search = SEARCH, fetch = FETCH }: Answers) {
  const logs: string[] = [];
  const outcomes: string[] = [];
  const holder = createSessionAuth({ [SESSION_COOKIE_ENV_VAR]: COOKIE_VALUE }, {
    onSettle: (line) => {
      outcomes.push(line);
    },
  });
  const { clients } = createTradeGovernor({
    http: { pricing: { send: ({ method }: HttpRequest) => Promise.resolve(method === 'POST' ? search : fetch) } },
    clock: createFakeClockPort(NOW),
    wait: () => Promise.resolve(),
    userAgent: 'test (x@y.test)',
    log: (line) => {
      logs.push(line);
    },
    auth: { holder, probe: { send: () => Promise.resolve(login) } },
  });
  const step = createPricingStep({
    client: clients.pricing,
    league: LEAGUE,
    rates: RATES,
    itemTypes: itemTypesOf({ result: [] }),
    dataset: [],
    clock: createFakeClockPort(NOW),
  });
  const first = await Promise.allSettled([step(ENTRY)]);
  const logsOfFirst = [...logs];
  const second = await Promise.allSettled([step(ENTRY)]);
  return { logs, logsOfFirst, outcomes, results: [...first, ...second] };
}

const UNREADABLE = { status: 'rejected', reason: expect.any(UnexpectedTradeResponseError) as unknown };

it('a block page with status 200 to a search: one line, and the same error as before', async () => {
  const { logs, results } = await priced({ search: BLOCK_PAGE });

  expect(logs).toEqual([`${PREFIX} leg=search ${EVIDENCE}`]);
  expect(results).toMatchObject([{ status: 'fulfilled' }, UNREADABLE]);
});

it('a block page with status 200 to a fetch: one line for each, and the same error as before', async () => {
  const { logs, results } = await priced({ fetch: BLOCK_PAGE });

  const line = `${PREFIX} leg=fetch ${EVIDENCE}`;
  expect(logs).toEqual([line, line]);
  expect(results).toMatchObject([UNREADABLE, UNREADABLE]);
});

it.each(['search', 'fetch'] as const)('a cut cookie in the page of a %s: the text is withheld', async (leg) => {
  const page = { ...BLOCK_PAGE, body: `<html>POESESSID=${COOKIE_VALUE.slice(0, 20)}` };

  const { logs } = await priced({ [leg]: page });

  expect(logs.at(-1)).toBe(`${PREFIX} leg=${leg} status=200 policy=- rules=- ${HINTS} body="[withheld]"`);
});

it.each([
  ['search', 1],
  ['fetch', 2],
] as const)('JSON of the wrong shape to a %s: %i line(s) for as many answers, with nothing of the body', async (leg, count) => {
  const { logs } = await priced({ [leg]: ok({ note: COOKIE_VALUE }) });

  expect(logs).toEqual(Array.from({ length: count }, () => `${PREFIX} leg=${leg} status=200 policy=- rules=- ${NO_HINTS}`));
});

it('a login search that names no rule keeps its present line, and gets no second one', async () => {
  const { logsOfFirst, outcomes, results } = await priced({ login: BLOCK_PAGE });

  expect(logsOfFirst).toEqual([`sync: the login check is still open: leg=probe ${EVIDENCE}`]);
  expect(outcomes).toEqual([]);
  expect(results[0]).toMatchObject(UNREADABLE);
});

it('a login search that settles has the evidence in its outcome line, and gets no second one', async () => {
  const { logs, outcomes, results } = await priced({ login: { ...BLOCK_PAGE, headers: { ...BLOCK_PAGE.headers, ...LIVE } } });

  expect(outcomes).toEqual([expect.stringContaining(`${HINTS} body="${PAD}[redacted]"`)]);
  expect(logs).toEqual([]);
  expect(results).toMatchObject([UNREADABLE, { status: 'fulfilled' }]);
});

it('readable answers, an empty search and an unreadable price give no line', async () => {
  const all = await Promise.all([
    priced({}),
    priced({ search: ok({ id: SEARCH_ID, result: [] }, LIVE) }),
    priced({ fetch: ok({ result: [{}] }, LIVE) }),
  ]);

  expect(all.flatMap(({ logs }) => logs)).toEqual([]);
});

it('a 405 still has one line', async () => {
  const { logs } = await priced({ search: { ...BLOCK_PAGE, status: 405 } });

  expect(logs).toEqual([`${PREFIX} leg=search ${EVIDENCE.replace('200', '405')}`]);
});
