import { spawnSync } from 'node:child_process';
import nodePath from 'node:path';

import { type DatasetFile, DatasetFileSchema } from '@poe/contracts';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '../../test/setup.ts';
import { checkPriceAge, DATASET_URLS } from './price-alert.ts';

const [BASES, JEWELS] = DATASET_URLS;
const NOW = Date.parse('2026-12-20T12:00:00.000Z');
const HOUR = 3_600_000;
const LEAGUE = 'Test League';

const hoursAgo = (hours: number, extraMs = 0): string => new Date(NOW - hours * HOUR - extraMs).toISOString();

type Price = DatasetFile['entries'][number]['price'];

const priced = (observedAt: string): Price => ({
  state: 'priced',
  observation: {
    league: LEAGUE,
    observedAt,
    priceDivine: 1,
    sampleSize: 10,
    exchangeObservation: { currencyId: 'divine', rate: 1, source: 'measured', league: LEAGUE, asOf: hoursAgo(0) },
  },
});

/** Every other time in the file is fresh, so only `observedAt` can make a run fail. */
const dataset = (...prices: readonly Price[]): DatasetFile => ({
  schemaVersion: '1.0.0',
  league: LEAGUE,
  generatedAt: hoursAgo(0),
  entries: prices.map((price, index) => ({ entryKey: `entry-${String(index)}`, price, lastAttemptedAt: hoursAgo(0) })),
  currencyRates: [],
});

const observed = (...times: readonly string[]): DatasetFile => dataset(...times.map((time) => priced(time)));
const UNPRICED = dataset({ state: 'no-listings' }, { state: 'not-yet-synced', reason: 'never-synced' }, { state: 'unresolvable' });

type Answer = () => Response;
const json = (body: unknown): Answer => () => HttpResponse.json(body as DatasetFile);

/** Gives the answers of `url` in turn, and the last one again after that. Returns the GET count. */
function serve(url: string, ...answers: readonly [Answer, ...Answer[]]): () => number {
  let gets = 0;
  server.use(
    http.get(url, () => {
      const answer = answers[Math.min(gets, answers.length - 1)] ?? answers[0];
      gets += 1;
      return answer();
    }),
  );
  return () => gets;
}

function serveBoth(bases: DatasetFile, jewels: DatasetFile): void {
  serve(BASES, json(bases));
  serve(JEWELS, json(jewels));
}

function sink() {
  const chunks: string[] = [];
  return {
    write: (text: string) => {
      chunks.push(text);
    },
    text: () => chunks.join(''),
  };
}

async function run(...arguments_: readonly string[]) {
  const out = sink();
  const error = sink();
  const pauses: number[] = [];
  const code = await checkPriceAge(arguments_, {
    now: () => NOW,
    pause: async (ms) => {
      pauses.push(ms);
      await Promise.resolve();
    },
    out,
    error,
  });
  return { code, out: out.text(), error: error.text(), pauses };
}

const TOO_OLD = 'the prices are too old';
const UNKNOWN = 'the age of the prices is unknown';

it('builds files that the schema accepts', () => {
  expect(DatasetFileSchema.safeParse(observed(hoursAgo(1))).success).toBe(true);
  expect(DatasetFileSchema.safeParse(UNPRICED).success).toBe(true);
});

describe('the age of the newest price', () => {
  it('passes a fresh price and prints its time, its age and the limit (E1)', async () => {
    serveBoth(observed(hoursAgo(13)), UNPRICED);
    expect(await run()).toEqual({
      code: 0,
      out: 'price-alert: the newest price is from 2026-12-19T23:00:00.000Z, 13 h 0 min ago; the limit is 14 h\n',
      error: '',
      pauses: [],
    });
  });

  it('passes a price exactly on the limit (E2)', async () => {
    serveBoth(observed(hoursAgo(14)), UNPRICED);
    expect(await run()).toMatchObject({ code: 0, error: '' });
  });

  it.each([
    ['one millisecond over the limit', hoursAgo(14, 1), '14 h 1 min ago'],
    ['15 hours old', hoursAgo(15), '15 h 0 min ago'],
  ])('fails a price %s and names time, age, limit and runbook (E3)', async (_name, time, age) => {
    serveBoth(observed(time), UNPRICED);
    const { code, out, error } = await run();
    expect({ code, out }).toEqual({ code: 1, out: '' });
    expect(error).toContain(TOO_OLD);
    expect(error).toContain(`${time}, ${age}; the limit is 14 h`);
    expect(error).toContain('ops/pi/README.md');
  });

  it('ignores the age of a frozen profile, in both orders (E4)', async () => {
    const frozen = observed(hoursAgo(42));
    const live = observed(hoursAgo(1));
    serveBoth(frozen, live);
    expect(await run()).toMatchObject({ code: 0, error: '' });
    serveBoth(live, frozen);
    expect(await run()).toMatchObject({ code: 0, error: '' });
  });

  it.each([0, 1, 2])('finds the newest price at position %i of its file (E5)', async (position) => {
    const times = [hoursAgo(20), hoursAgo(30), hoursAgo(40)];
    times[position] = hoursAgo(2);
    serveBoth(observed(...times), UNPRICED);
    const { code, out } = await run();
    expect(code).toBe(0);
    expect(out).toContain('2 h 0 min ago');
  });

  it('lets the other file decide when one holds no price (E6)', async () => {
    serveBoth(UNPRICED, observed(hoursAgo(1)));
    expect(await run()).toMatchObject({ code: 0, error: '' });
    serveBoth(UNPRICED, observed(hoursAgo(15)));
    expect(await run()).toMatchObject({ code: 1, error: expect.stringContaining(TOO_OLD) as unknown });
  });

  it('fails when no file holds a price (E7)', async () => {
    serveBoth(UNPRICED, dataset());
    const { code, error } = await run();
    expect(code).toBe(1);
    expect(error).toContain('no file holds a price');
    expect(error).not.toContain(TOO_OLD);
  });

  it('fails on a newest price in the future, also by one millisecond (E10)', async () => {
    serveBoth(observed(hoursAgo(1), hoursAgo(0, -1)), UNPRICED);
    const { code, error } = await run();
    expect(code).toBe(1);
    expect(error).toContain('2026-12-20T12:00:00.001Z, which is in the future');
    expect(error).not.toContain(TOO_OLD);
  });

  it('reads no other time of the file (E14)', async () => {
    serveBoth(observed(hoursAgo(15)), observed(hoursAgo(16)));
    expect(await run()).toMatchObject({ code: 1, error: expect.stringContaining(TOO_OLD) as unknown });
  });

  it('compares instants, not texts (E14)', async () => {
    // As text, '…:00Z' sorts after '…:00.500Z', which is the later instant.
    serveBoth(observed('2026-12-20T10:00:00Z', '2026-12-20T10:00:00.500Z'), UNPRICED);
    expect(await run()).toMatchObject({ code: 0, out: expect.stringContaining('2026-12-20T10:00:00.500Z') as unknown });
  });
});

describe('a file that cannot be read', () => {
  const failures: readonly (readonly [string, Answer, string])[] = [
    ['HTTP 404', () => new HttpResponse(undefined, { status: 404 }), 'HTTP 404'],
    // The file is right and only the status is wrong.
    ['HTTP 500 with a fresh file', () => HttpResponse.json(observed(hoursAgo(1)), { status: 500 }), 'HTTP 500'],
    ['a network error', () => HttpResponse.error(), 'TypeError: Failed to fetch'],
    ['a body that is not JSON', () => new HttpResponse('<html>'), 'SyntaxError'],
    ['a schema refusal', json({ ...observed(hoursAgo(1)), generatedAt: 'yesterday' }), 'is refused: generatedAt'],
  ];
  const cases = failures.flatMap(([name, answer, reason]) => [
    { name, answer, reason, broken: BASES, healthy: JEWELS },
    { name, answer, reason, broken: JEWELS, healthy: BASES },
  ]);

  it.each(cases)('fails on $name at $broken while the other file is fresh (E8)', async ({ answer, reason, broken, healthy }) => {
    const gets = serve(broken, answer);
    serve(healthy, json(observed(hoursAgo(1))));
    const { code, out, error, pauses } = await run();
    expect({ code, out, gets: gets(), pauses }).toEqual({ code: 1, out: '', gets: 2, pauses: [30_000] });
    expect(error).toContain(UNKNOWN);
    expect(error).toContain(broken);
    expect(error).not.toContain(healthy);
    expect(error).toContain(reason);
    expect(error).not.toContain(TOO_OLD);
  });

  it.each(DATASET_URLS)('tries %s once more after a pause (E9)', async (flaky) => {
    serveBoth(UNPRICED, UNPRICED);
    const gets = serve(flaky, () => HttpResponse.error(), json(observed(hoursAgo(1))));
    const { code, error, pauses } = await run();
    expect({ code, error, pauses, gets: gets() }).toEqual({ code: 0, error: '', pauses: [30_000], gets: 2 });
  });
});

describe('--limit-hours', () => {
  it('fails a fresh price at a limit of 0 (E11)', async () => {
    serveBoth(observed(hoursAgo(1)), UNPRICED);
    expect(await run('--limit-hours', '0')).toMatchObject({ code: 1, error: expect.stringContaining('the limit is 0 h') as unknown });
  });

  it('takes a part of an hour (E11)', async () => {
    serveBoth(observed(hoursAgo(1.5)), UNPRICED);
    expect(await run('--limit-hours', '1.5')).toMatchObject({ code: 0 });
    serveBoth(observed(hoursAgo(1.5, 1)), UNPRICED);
    expect(await run('--limit-hours', '1.5')).toMatchObject({ code: 1, error: expect.stringContaining('the limit is 1.5 h') as unknown });
  });

  it.each([[['--limit-hours', '']], [['--limit-hours=']]])('reads the empty %j as the default (E12)', async (arguments_) => {
    serveBoth(observed(hoursAgo(13)), UNPRICED);
    expect(await run(...arguments_)).toMatchObject({ code: 0, out: expect.stringContaining('the limit is 14 h') as unknown });
  });

  it.each([
    [['--limit-hours', 'abc']],
    [['--limit-hours', '-1']],
    [['--limit-hours=-1']],
    [['--limit-hours', 'NaN']],
    [['--limit-hours', 'Infinity']],
    [['--limit-hours', '9'.repeat(400)]],
    [['--limit-hours', ' ']],
    [['--limit-hours']],
    [['--limit', '14']],
    [['14']],
  ])('refuses %j with the usage text and sends no GET (E13)', async (arguments_) => {
    // No handler is set, so a GET fails the test through `test/setup.ts`.
    const { code, out, error } = await run(...arguments_);
    expect({ code, out }).toEqual({ code: 1, out: '' });
    expect(error).toContain('usage: node tools/price-alert/price-alert.ts');
  });
});

it('ends the process with status 1 when the check fails', () => {
  // A wrong limit, because it stops before any GET: the child has no network guard.
  const script = nodePath.join(import.meta.dirname, 'price-alert.ts');
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, '--limit-hours=abc'], { encoding: 'utf8' });
  expect({ status, stdout }).toEqual({ status: 1, stdout: '' });
  expect(stderr).toContain('usage: node tools/price-alert/price-alert.ts');
});
