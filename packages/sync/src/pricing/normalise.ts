/** Divine normalisation at the sync boundary: pure, no rate request (AD-20). */

import type { CurrencyRate, CurrencyRateFallbackRecord, LeagueId } from '@poe/contracts';

/** The one currency whose rate is exactly `1` by definition (AD-20). */
export const DIVINE_CURRENCY_ID = 'divine';

const DIVINE_DECIMALS = 4;
const DIVINE_SCALE = 10 ** DIVINE_DECIMALS;

/** Rounds to 4 decimal places, once per value; `core` never re-rounds. */
export function roundDivine(value: number): number {
  return Math.round((value + Number.EPSILON) * DIVINE_SCALE) / DIVINE_SCALE;
}

// A rate from another league is missing, never relabelled (AD-19, AD-20). Divine is always 1,
// and the first current entry of a currency wins.
export function currentRates(
  rates: readonly CurrencyRate[],
  league: LeagueId,
): ReadonlyMap<string, CurrencyRate> {
  const current = new Map<string, CurrencyRate>();
  for (const rate of rates) {
    if (rate.league !== league || current.has(rate.currencyId)) {
      continue;
    }
    current.set(rate.currencyId, rate.currencyId === DIVINE_CURRENCY_ID ? { ...rate, rate: 1 } : rate);
  }
  return current;
}

/** The raw `amount × rate`, unrounded; the caller rounds once with `roundDivine` (AD-16). */
export function toDivine(amount: number, rate: CurrencyRate): number {
  return amount * rate.rate;
}

// The values in their given order, never re-sorted (AD-16). Throws on an empty sample: no
// listings is `no-listings`, never a price.
export function meanOfFirstTwo(values: readonly number[]): number {
  const [first, second] = values;
  if (first === undefined) {
    throw new RangeError('meanOfFirstTwo: an empty sample has no price');
  }
  return second === undefined ? first : (first + second) / 2;
}

/** Divine at exactly 1, every other rate at 4dp; `league` and `asOf` pass through (AD-20). */
export function outputRate(rate: CurrencyRate): CurrencyRate {
  return {
    currencyId: rate.currencyId,
    rate: rate.currencyId === DIVINE_CURRENCY_ID ? 1 : roundDivine(rate.rate),
    source: rate.source,
    league: rate.league,
    asOf: rate.asOf,
  };
}

/** The whole rate set as `sync` writes it out, in the file's own order. */
export function outputRates(rates: readonly CurrencyRate[]): CurrencyRate[] {
  return rates.map((rate) => outputRate(rate));
}

/** The rate set the chunk prices and publishes with, and a report record per replaced rate. */
export interface ResolvedRates {
  readonly rates: readonly CurrencyRate[];
  readonly records: readonly CurrencyRateFallbackRecord[];
}

function isPublishable(rate: CurrencyRate): boolean {
  const published = outputRate(rate).rate;
  return Number.isFinite(published) && published > 0;
}

// A rate that publishes as 0 would make the dataset unwritable, so the previous dataset's rate of
// the same currency and league is kept with its own asOf, or the currency goes unpriced (AD-20).
export function resolveRates(
  loaded: readonly CurrencyRate[],
  published: readonly CurrencyRate[],
): ResolvedRates {
  const rates: CurrencyRate[] = [];
  const records: CurrencyRateFallbackRecord[] = [];
  for (const rate of loaded) {
    if (rate.currencyId === DIVINE_CURRENCY_ID || isPublishable(rate)) {
      rates.push(rate);
      continue;
    }
    const subject = { kind: 'currency-rate-fallback', currencyId: rate.currencyId, league: rate.league } as const;
    const fileRate = Number.isFinite(rate.rate) ? { fileRate: rate.rate } : {};
    const lastGood = published.find(
      (candidate) =>
        candidate.currencyId === rate.currencyId && candidate.league === rate.league && isPublishable(candidate),
    );
    if (lastGood === undefined) {
      records.push({ ...subject, action: 'skipped', ...fileRate });
      continue;
    }
    rates.push(lastGood);
    records.push({
      ...subject,
      action: 'kept',
      ...fileRate,
      keptRate: lastGood.rate,
      keptAsOf: lastGood.asOf,
    });
  }
  return { rates, records };
}
