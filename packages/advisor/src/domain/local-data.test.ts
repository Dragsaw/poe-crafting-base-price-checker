import { describe, expect, it } from 'vitest';

import { isStale } from './local-data.ts';

const TAP_AT = '2026-12-08T12:00:00.000Z';

describe('the stale bound (E04-REQ-04, INV-17, OQ-34)', () => {
  it.each([
    ['23 h 59 min', '2026-12-07T12:01:00.000Z', false],
    ['exactly 24 h', '2026-12-07T12:00:00.000Z', false],
    ['24 h 1 min', '2026-12-07T11:59:00.000Z', true],
    ['a fetch time after the tap', '2026-12-08T13:00:00.000Z', false],
    ['an unparsable fetch time', 'not a time', false],
  ])('a set validated %s before the tap (%s) is stale: %s', (_label, fetchedAt, expected) => {
    expect(isStale(fetchedAt, TAP_AT)).toBe(expected);
  });
});
