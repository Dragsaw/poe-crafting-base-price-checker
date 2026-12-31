import { PUBLISHED_MINIMUM_DIVINE } from '@poe/contracts';
import type { CurrencyRate } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { currentRates, meanOfFirstTwo, outputRates, resolveRates, roundDivine, toDivine } from './normalise.ts';

const LEAGUE = 'Forbidden Rites';

function rate(currencyId: string, value: number, league = LEAGUE): CurrencyRate {
  return { currencyId, rate: value, source: 'measured', league, asOf: '2026-09-26T00:00:00Z' };
}

describe('currentRates', () => {
  it('keeps only rates whose own league is the active one', () => {
    const current = currentRates([rate('exalted', 0.002), rate('chaos', 0.13, 'Standard')], LEAGUE);
    expect(current.keys().toArray()).toEqual(['exalted']);
  });

  it('pins divine at exactly 1', () => {
    expect(currentRates([rate('divine', 0.97)], LEAGUE).get('divine')?.rate).toBe(1);
  });
});

describe('toDivine and roundDivine', () => {
  it('normalises with n × rate unrounded, and roundDivine rounds to 4dp', () => {
    expect(toDivine(3, rate('exalted', 0.002012))).toBeCloseTo(0.006036, 10);
    expect(toDivine(7, rate('chaos', 0.13078))).toBeCloseTo(0.91546, 10);
    expect(roundDivine(1.00005)).toBeCloseTo(1.0001, 10);
    expect(roundDivine(2)).toBe(2);
  });
});

it('PUBLISHED_MINIMUM_DIVINE is one step of the rounding (AD-20)', () => {
  expect(roundDivine(PUBLISHED_MINIMUM_DIVINE)).toBe(PUBLISHED_MINIMUM_DIVINE);
  expect(roundDivine(PUBLISHED_MINIMUM_DIVINE * 0.49)).toBe(0);
  expect(roundDivine(PUBLISHED_MINIMUM_DIVINE * 1.51)).toBeCloseTo(PUBLISHED_MINIMUM_DIVINE * 2, 10);
});

describe('meanOfFirstTwo', () => {
  it('takes the mean of the first two values in the given order, never re-sorted', () => {
    expect(meanOfFirstTwo([9, 4, 1, 10, 2, 8, 3, 7, 6, 5])).toBe(6.5);
  });

  it('takes the one value of a single-value sample', () => {
    expect(meanOfFirstTwo([3])).toBe(3);
  });

  it('refuses an empty sample', () => {
    expect(() => meanOfFirstTwo([])).toThrow(RangeError);
  });
});

describe('outputRates', () => {
  it('writes divine at 1, other rates at 4dp, league and asOf verbatim', () => {
    const rates = [
      rate('divine', 1.2),
      rate('exalted', 0.002012),
      { ...rate('chaos', 0.13078, 'Standard'), asOf: '2025-01-01T00:00:00Z' },
    ];

    expect(outputRates(rates)).toEqual([
      rate('divine', 1),
      rate('exalted', 0.002),
      { ...rate('chaos', 0.1308, 'Standard'), asOf: '2025-01-01T00:00:00Z' },
    ]);
  });

  it('floors a positive rate that rounds to 0 at 0.0001', () => {
    expect(outputRates([rate('greater-orb-of-transmutation', 0.0000216)])).toEqual([
      rate('greater-orb-of-transmutation', 0.0001),
    ]);
  });
});

describe('resolveRates', () => {
  const LAST_GOOD = { ...rate('greater-orb-of-transmutation', 0.0112), asOf: '2026-12-04T03:00:08Z' };

  it('passes a rate below the floor through and reports it floored', () => {
    const loaded = [rate('divine', 1), rate('greater-orb-of-transmutation', 0.0000216)];

    expect(resolveRates(loaded, [LAST_GOOD])).toEqual({
      rates: loaded,
      records: [
        { kind: 'currency-rate-fallback', currencyId: 'greater-orb-of-transmutation', league: LEAGUE, action: 'floored', fileRate: 0.0000216 },
      ],
    });
  });

  it('keeps a rate that publishes above 0 and raises no record', () => {
    const loaded = [rate('divine', 1), rate('greater-orb-of-transmutation', 0.0003)];

    expect(resolveRates(loaded, [LAST_GOOD])).toEqual({ rates: loaded, records: [] });
  });

  it('keeps the last good rate, with its own asOf, when the loaded rate is 0', () => {
    const loaded = [rate('divine', 1), rate('greater-orb-of-transmutation', 0)];

    expect(resolveRates(loaded, [rate('divine', 1), LAST_GOOD])).toEqual({
      rates: [rate('divine', 1), LAST_GOOD],
      records: [
        {
          kind: 'currency-rate-fallback',
          currencyId: 'greater-orb-of-transmutation',
          league: LEAGUE,
          action: 'kept',
          fileRate: 0,
          keptRate: 0.0112,
          keptAsOf: '2026-12-04T03:00:08Z',
        },
      ],
    });
  });

  it('skips the currency when no last good rate exists', () => {
    const loaded = [rate('divine', 1), rate('greater-orb-of-transmutation', 0)];

    expect(resolveRates(loaded, [])).toEqual({
      rates: [rate('divine', 1)],
      records: [{ kind: 'currency-rate-fallback', currencyId: 'greater-orb-of-transmutation', league: LEAGUE, action: 'skipped', fileRate: 0 }],
    });
  });

  it('treats a last good rate of another league as none', () => {
    const resolved = resolveRates([rate('chaos', 0)], [rate('chaos', 0.0875, 'Standard')]);

    expect(resolved.rates).toEqual([]);
    expect(resolved.records).toEqual([{ kind: 'currency-rate-fallback', currencyId: 'chaos', league: LEAGUE, action: 'skipped', fileRate: 0 }]);
  });

  it.each([
    ['negative', -0.002, { fileRate: -0.002 }],
    ['NaN', NaN, {}],
    ['Infinity', Infinity, {}],
  ])('handles a %s rate the same way as 0', (_label, value, fileRate) => {
    const kept = resolveRates([rate('greater-orb-of-transmutation', value)], [LAST_GOOD]);
    const skipped = resolveRates([rate('greater-orb-of-transmutation', value)], []);

    expect(kept.rates).toEqual([LAST_GOOD]);
    expect(kept.records).toEqual([
      expect.objectContaining({ action: 'kept', keptRate: 0.0112, ...fileRate }),
    ]);
    expect(skipped).toEqual({
      rates: [],
      records: [{ kind: 'currency-rate-fallback', currencyId: 'greater-orb-of-transmutation', league: LEAGUE, action: 'skipped', ...fileRate }],
    });
  });

  it('never replaces divine', () => {
    expect(resolveRates([rate('divine', 0)], [])).toEqual({ rates: [rate('divine', 0)], records: [] });
  });
});
