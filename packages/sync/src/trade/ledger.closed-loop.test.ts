import { expect, it } from 'vitest';

import { EMPTY_LEDGER, recordObservation, spreadBeforeNext } from './ledger.ts';
import { parseRateLimitHeaders } from './rate-limit-headers.ts';

const POLICY = 'trade-search-request-limit';
const START_MS = Date.parse('2026-09-20T12:00:00.000Z');
const PERIODS = 5;

interface LoopResult {
  readonly maxUsed: number;
  readonly share: number;
}

function runLoop(hits: number, seconds: number): LoopResult {
  const periodMs = seconds * 1000;
  const sent: number[] = [];
  let ledger = EMPTY_LEDGER;
  let elapsedMs = 0;
  let maxUsed = 0;

  while (elapsedMs < PERIODS * periodMs) {
    const nowMs = elapsedMs;
    sent.push(nowMs);
    const used = sent.filter((at) => at > nowMs - periodMs).length;
    maxUsed = Math.max(maxUsed, used);
    if (used >= hits) {
      // Already unsafe. A pacer that asks for no delay would never advance the clock.
      break;
    }

    const now = new Date(START_MS + nowMs).toISOString();
    const headers = parseRateLimitHeaders({
      'x-rate-limit-policy': POLICY,
      'x-rate-limit-rules': 'Ip',
      'x-rate-limit-ip': `${String(hits)}:${String(seconds)}:60`,
      'x-rate-limit-ip-state': `${String(used)}:${String(seconds)}:0`,
    });
    ledger = recordObservation(ledger, headers, now);
    elapsedMs += Math.ceil(spreadBeforeNext(ledger, POLICY, now).delayMs);
  }

  const afterFirst = sent.filter((at) => at >= periodMs).length;
  return { maxUsed, share: afterFirst / ((PERIODS - 1) * hits) };
}

it.each([300, 600, 1200])('never fills %i:21600, and holds a share just below 0.65', (hits) => {
  const { maxUsed, share } = runLoop(hits, 21_600);

  expect(maxUsed).toBeLessThan(hits);
  expect(share).toBeGreaterThanOrEqual(0.64);
  expect(share).toBeLessThan(0.65);
});

it.each([
  { hits: 30, seconds: 300 },
  { hits: 15, seconds: 60 },
  { hits: 5, seconds: 10 },
])('never fills $hits:$seconds', ({ hits, seconds }) => {
  expect(runLoop(hits, seconds).maxUsed).toBeLessThan(hits);
});
