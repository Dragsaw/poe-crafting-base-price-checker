import { expect, it } from 'vitest';

import {
  derivedYieldDelayMs,
  EMPTY_LEDGER,
  evenIntervalMs,
  paceBeforeNext,
  recordObservation,
  spreadBeforeNext,
} from './ledger.ts';
import { parseRateLimitHeaders } from './rate-limit-headers.ts';

const SEARCH_POLICY = 'trade-search-request-limit';
const FETCH_POLICY = 'trade-fetch-request-limit';

const AT = '2026-09-20T12:00:00.000Z';

function ledgerFrom(
  headers: Readonly<Record<string, string>>,
  observedAt: string = AT,
): ReturnType<typeof recordObservation> {
  return recordObservation(EMPTY_LEDGER, parseRateLimitHeaders(headers), observedAt);
}

// I/O matrix: cold start.
it('asks for no delay when nothing has been observed for the policy', () => {
  expect(paceBeforeNext(EMPTY_LEDGER, SEARCH_POLICY, AT).delayMs).toBe(0);
  expect(paceBeforeNext(EMPTY_LEDGER, undefined, AT).delayMs).toBe(0);
});

it('leaves the ledger untouched when a response named no policy', () => {
  expect(recordObservation(EMPTY_LEDGER, parseRateLimitHeaders({}), AT)).toBe(EMPTY_LEDGER);
});

it('leaves the ledger untouched when every named rule was skipped', () => {
  const ledger = recordObservation(
    EMPTY_LEDGER,
    parseRateLimitHeaders({
      'x-rate-limit-policy': SEARCH_POLICY,
      'x-rate-limit-rules': 'Ip',
      'x-rate-limit-ip': 'banana',
      'x-rate-limit-ip-state': '1:10:0',
    }),
    AT,
  );

  expect(ledger).toBe(EMPTY_LEDGER);
});

it('asks for no delay while the allowance still has room', () => {
  const ledger = ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '5:10:60',
    'x-rate-limit-ip-state': '4:10:0',
  });

  expect(paceBeforeNext(ledger, SEARCH_POLICY, AT).delayMs).toBe(0);
});

// I/O matrix: tightest bucket governs.
it('waits out the tightest unsatisfied bucket across every rule in the policy', () => {
  const ledger = ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip,Client',
    // Ip has room on its short bucket and is saturated on its long one.
    'x-rate-limit-ip': '5:10:60,15:60:300',
    'x-rate-limit-ip-state': '4:10:0,15:60:0',
    // Client is saturated on a window tighter still than 60s? No — it is
    // WIDER, at 300s, and therefore the one that governs. "Tightest" is the
    // bucket that makes you wait longest, not the one with the smallest window.
    'x-rate-limit-client': '30:300:1800',
    'x-rate-limit-client-state': '30:300:0',
  });

  const decision = paceBeforeNext(ledger, SEARCH_POLICY, AT);

  expect(decision.delayMs).toBe(300_000);
  expect(decision.rule).toBe('Client');
  expect(decision.cause).toBe('window');
  expect(decision.bucket).toEqual({ hits: 30, seconds: 300, penalty: 1800 });
});

it('counts the time already elapsed since the observation against the wait', () => {
  const ledger = ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '5:10:60',
    'x-rate-limit-ip-state': '5:10:0',
  });

  expect(paceBeforeNext(ledger, SEARCH_POLICY, '2026-09-20T12:00:04.000Z').delayMs).toBe(6000);
  // Past the window, the bucket is satisfied again with no new observation.
  expect(paceBeforeNext(ledger, SEARCH_POLICY, '2026-09-20T12:00:11.000Z').delayMs).toBe(0);
});

it('waits out a penalty the state reports, whatever the consumption says', () => {
  const ledger = ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '5:10:60',
    'x-rate-limit-ip-state': '1:10:45',
  });

  const decision = paceBeforeNext(ledger, SEARCH_POLICY, AT);

  expect(decision.delayMs).toBe(45_000);
  expect(decision.cause).toBe('penalty');
});

it('treats an unparseable instant as no elapsed time rather than as NaN', () => {
  const ledger = ledgerFrom(
    {
      'x-rate-limit-policy': SEARCH_POLICY,
      'x-rate-limit-rules': 'Ip',
      'x-rate-limit-ip': '5:10:60',
      'x-rate-limit-ip-state': '5:10:0',
    },
    'not-an-instant',
  );

  expect(paceBeforeNext(ledger, SEARCH_POLICY, AT).delayMs).toBe(10_000);
});

// I/O matrix: policies do not cross.
it('keeps a ledger per policy, so one bucket never paces the other', () => {
  let ledger = ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '5:10:60',
    'x-rate-limit-ip-state': '5:10:0',
  });
  ledger = recordObservation(
    ledger,
    parseRateLimitHeaders({
      'x-rate-limit-policy': FETCH_POLICY,
      'x-rate-limit-rules': 'Ip',
      'x-rate-limit-ip': '12:4:10',
      'x-rate-limit-ip-state': '1:4:0',
    }),
    AT,
  );

  expect(paceBeforeNext(ledger, SEARCH_POLICY, AT).delayMs).toBe(10_000);
  expect(paceBeforeNext(ledger, FETCH_POLICY, AT).delayMs).toBe(0);
});

it('derives a yield delay from the penalty of the bucket that was overspent', () => {
  const ledger = ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '5:10:60,15:60:300',
    'x-rate-limit-ip-state': '5:10:0,6:60:0',
  });

  expect(derivedYieldDelayMs(ledger, SEARCH_POLICY)).toBe(60_000);
});

it('falls back to the largest declared penalty when no bucket is visibly overspent', () => {
  const ledger = ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': '5:10:60,15:60:300',
    'x-rate-limit-ip-state': '1:10:0,1:60:0',
  });

  expect(derivedYieldDelayMs(ledger, SEARCH_POLICY)).toBe(300_000);
});

it('derives nothing for a policy it has never observed', () => {
  expect(derivedYieldDelayMs(EMPTY_LEDGER, SEARCH_POLICY)).toBe(0);
  expect(derivedYieldDelayMs(EMPTY_LEDGER, undefined)).toBe(0);
});

// The spread pacer (AD-8, AD-45), on the measured search buckets.
const TARGET_SHARE = 0.88;
const MEASURED_SEARCH = '5:10:60,30:300:1800,600:21600:3600';

function searchLedger(state: string): ReturnType<typeof recordObservation> {
  return ledgerFrom(
    {
      'x-rate-limit-policy': SEARCH_POLICY,
      'x-rate-limit-rules': 'Ip',
      'x-rate-limit-ip': MEASURED_SEARCH,
      'x-rate-limit-ip-state': state,
    },
    AT,
  );
}

it('spreads nothing on a cold policy: the first request goes out at once', () => {
  expect(spreadBeforeNext(EMPTY_LEDGER, SEARCH_POLICY, AT).delayMs).toBe(0);
  expect(spreadBeforeNext(EMPTY_LEDGER, undefined, AT).delayMs).toBe(0);
});

it('waits the largest gap over the buckets of the policy, and names its bucket', () => {
  const ledger = searchLedger('1:10:0,20:300:0,100:21600:0');

  const decision = spreadBeforeNext(ledger, SEARCH_POLICY, AT);

  expect(decision.delayMs).toBeCloseTo(21_600_000 / (TARGET_SHARE * 600));
  expect(decision.cause).toBe('spread');
  expect(decision.bucket).toEqual({ hits: 600, seconds: 21_600, penalty: 3600 });
  // The batch pacer sees every bucket satisfied and asks nothing.
  expect(paceBeforeNext(ledger, SEARCH_POLICY, AT).delayMs).toBe(0);
});

it('subtracts the time elapsed since the reading from the spread', () => {
  const ledger = searchLedger('1:10:0,20:300:0,100:21600:0');

  expect(spreadBeforeNext(ledger, SEARCH_POLICY, '2026-09-20T12:00:10.000Z').delayMs).toBeCloseTo(
    21_600_000 / (TARGET_SHARE * 600) - 10_000,
  );
  expect(spreadBeforeNext(ledger, SEARCH_POLICY, '2026-09-20T12:01:00.000Z').delayMs).toBe(0);
});

it('falls back to paceBeforeNext on a full bucket', () => {
  const full = searchLedger('1:10:0,30:300:0,100:21600:0');
  expect(spreadBeforeNext(full, SEARCH_POLICY, AT)).toEqual(paceBeforeNext(full, SEARCH_POLICY, AT));
  expect(spreadBeforeNext(full, SEARCH_POLICY, AT)).toEqual(
    expect.objectContaining({ delayMs: 300_000, cause: 'window' }),
  );
});

it('falls back to paceBeforeNext on a restricted bucket', () => {
  const ledger = searchLedger('1:10:0,1:300:1800,1:21600:0');

  expect(spreadBeforeNext(ledger, SEARCH_POLICY, AT)).toEqual(paceBeforeNext(ledger, SEARCH_POLICY, AT));
  expect(spreadBeforeNext(ledger, SEARCH_POLICY, AT)).toEqual(
    expect.objectContaining({ delayMs: 1_800_000, cause: 'penalty' }),
  );
});

it('lets a later State reading, other traffic on the IP included, override the ledger', () => {
  const first = searchLedger('1:10:0,1:300:0,1:21600:0');
  const later = recordObservation(
    first,
    parseRateLimitHeaders({
      'x-rate-limit-policy': SEARCH_POLICY,
      'x-rate-limit-rules': 'Ip',
      'x-rate-limit-ip': MEASURED_SEARCH,
      'x-rate-limit-ip-state': '1:10:0,20:300:0,528:21600:0',
    }),
    AT,
  );

  expect(spreadBeforeNext(first, SEARCH_POLICY, AT).delayMs).toBeCloseTo(
    21_600_000 / (TARGET_SHARE * 600),
  );
  expect(spreadBeforeNext(later, SEARCH_POLICY, AT).delayMs).toBeCloseTo(21_600_000 / (600 - 528));
});

function oneBucketLedger(hits: number, seconds: number, used: number): ReturnType<typeof recordObservation> {
  return ledgerFrom({
    'x-rate-limit-policy': SEARCH_POLICY,
    'x-rate-limit-rules': 'Ip',
    'x-rate-limit-ip': `${String(hits)}:${String(seconds)}:60`,
    'x-rate-limit-ip-state': `${String(used)}:${String(seconds)}:0`,
  });
}

it.each([300, 600, 1200])('keeps a fixed gap below the threshold of %i:21600', (hits) => {
  const ledger = oneBucketLedger(hits, 21_600, 100);

  const decision = spreadBeforeNext(ledger, SEARCH_POLICY, AT);

  expect(decision.delayMs).toBeCloseTo(21_600_000 / (TARGET_SHARE * hits));
  expect(decision.cause).toBe('spread');
  expect(spreadBeforeNext(oneBucketLedger(hits, 21_600, 1), SEARCH_POLICY, AT)).toEqual(decision);
  expect(spreadBeforeNext(ledger, SEARCH_POLICY, '2026-09-20T12:01:22.000Z').delayMs).toBe(0);
});

it.each([
  { hits: 5, seconds: 10, used: 4 },
  { hits: 30, seconds: 300, used: 26 },
  { hits: 600, seconds: 21_600, used: 528 },
  { hits: 1, seconds: 10, used: 0 },
])('spreads the free slots of $hits:$seconds at $used used', ({ hits, seconds, used }) => {
  const ledger = oneBucketLedger(hits, seconds, used);

  expect(spreadBeforeNext(ledger, SEARCH_POLICY, AT).delayMs).toBe((seconds * 1000) / (hits - used));
});

it('subtracts the time elapsed since the reading from the free-slot gap', () => {
  const ledger = oneBucketLedger(600, 21_600, 528);

  expect(spreadBeforeNext(ledger, SEARCH_POLICY, '2026-09-20T12:00:10.000Z').delayMs).toBe(
    21_600_000 / (600 - 528) - 10_000,
  );
  expect(spreadBeforeNext(ledger, SEARCH_POLICY, '2026-09-20T12:05:01.000Z').delayMs).toBe(0);
});

it('lets an earlier bucket govern when its spread gap is the larger', () => {
  const decision = spreadBeforeNext(searchLedger('1:10:0,26:300:0,100:21600:0'), SEARCH_POLICY, AT);

  expect(decision.delayMs).toBe(300_000 / (30 - 26));
  expect(decision.bucket).toEqual({ hits: 30, seconds: 300, penalty: 1800 });
});

it('lets a longer spread gap govern over the window of a full short bucket', () => {
  const decision = spreadBeforeNext(searchLedger('5:10:0,1:300:0,100:21600:0'), SEARCH_POLICY, AT);

  expect(decision.delayMs).toBeCloseTo(21_600_000 / (TARGET_SHARE * 600));
  expect(decision.cause).toBe('spread');
  expect(decision.bucket).toEqual({ hits: 600, seconds: 21_600, penalty: 3600 });
});

it('steps the gap up at the threshold', () => {
  const below = spreadBeforeNext(oneBucketLedger(600, 21_600, 527), SEARCH_POLICY, AT).delayMs;
  const at = spreadBeforeNext(oneBucketLedger(600, 21_600, 528), SEARCH_POLICY, AT).delayMs;

  expect(below).toBeCloseTo(21_600_000 / (TARGET_SHARE * 600));
  expect(at).toBe(21_600_000 / (600 - 528));
});

it('keeps the decision of paceBeforeNext for a policy it has never observed', () => {
  const ledger = oneBucketLedger(600, 21_600, 100);

  expect(spreadBeforeNext(EMPTY_LEDGER, SEARCH_POLICY, AT)).toEqual(paceBeforeNext(EMPTY_LEDGER, SEARCH_POLICY, AT));
  expect(spreadBeforeNext(ledger, FETCH_POLICY, AT)).toEqual(paceBeforeNext(ledger, FETCH_POLICY, AT));
  expect(spreadBeforeNext(ledger, undefined, AT)).toEqual(paceBeforeNext(ledger, undefined, AT));
});

it("gives the tightest bucket's even interval, the largest seconds × 1000 / hits", () => {
  expect(evenIntervalMs(searchLedger('1:10:0,1:300:0,1:21600:0'), SEARCH_POLICY)).toBe(36_000);
  expect(evenIntervalMs(EMPTY_LEDGER, SEARCH_POLICY)).toBeUndefined();
  expect(evenIntervalMs(EMPTY_LEDGER, undefined)).toBeUndefined();
});
