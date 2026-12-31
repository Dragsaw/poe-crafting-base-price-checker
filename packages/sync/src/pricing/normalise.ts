/** Divine normalisation at the sync boundary: pure, no rate request (AD-20). */

import { PUBLISHED_MINIMUM_DIVINE } from '@poe/contracts';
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

/** A positive price that rounds to 0 at 4dp publishes as `PUBLISHED_MINIMUM_DIVINE`, as a rate does (AD-20). */
export function roundPrice(value: number): number {
  return Math.max(roundDivine(value), PUBLISHED_MINIMUM_DIVINE);
}

/** The raw `amount × rate`, unrounded; the caller rounds once with `roundDivine` (AD-16). */
export function toDivine(amount: number, rate: CurrencyRate): number {
  return amount * rate.rate;
}

// Takes the values in the order given; the caller orders them (AD-16). Throws on an empty sample: no
// listings is `no-listings`, never a price.
export function meanOfFirstTwo(values: readonly number[]): number {
  const [first, second] = values;
  if (first === undefined) {
    throw new RangeError('meanOfFirstTwo: an empty sample has no price');
  }
  return second === undefined ? first : (first + second) / 2;
}

function isUsable(rate: number): boolean {
  return Number.isFinite(rate) && rate > 0;
}

function isFloored(rate: number): boolean {
  return isUsable(rate) && roundDivine(rate) < PUBLISHED_MINIMUM_DIVINE;
}

function publishedRate(rate: CurrencyRate): number {
  if (rate.currencyId === DIVINE_CURRENCY_ID) {
    return 1;
  }
  return isFloored(rate.rate) ? PUBLISHED_MINIMUM_DIVINE : roundDivine(rate.rate);
}

/** Divine at exactly 1, every other rate at 4dp, a positive one at least `PUBLISHED_MINIMUM_DIVINE` (AD-20). */
export function outputRate(rate: CurrencyRate): CurrencyRate {
  return {
    currencyId: rate.currencyId,
    rate: publishedRate(rate),
    source: rate.source,
    league: rate.league,
    asOf: rate.asOf,
  };
}

/** The whole rate set as `sync` writes it out, in the file's own order. */
export function outputRates(rates: readonly CurrencyRate[]): CurrencyRate[] {
  return rates.map((rate) => outputRate(rate));
}

/** The loaded rates without the currencies that the profile does not use (AD-48). */
export function withoutCurrencies(rates: readonly CurrencyRate[], unusedIds: readonly string[] = []): readonly CurrencyRate[] {
  return rates.filter(({ currencyId }) => !unusedIds.includes(currencyId));
}

/** The rate set the chunk prices and publishes with, and a report record per replaced rate. */
export interface ResolvedRates {
  readonly rates: readonly CurrencyRate[];
  readonly records: readonly CurrencyRateFallbackRecord[];
}

// A rate of 0 or less, or not finite, would make the dataset unwritable, so the previous dataset's
// rate of the same currency and league is kept with its own asOf, or the currency goes unpriced.
// A floored rate is reported too (AD-20).
export function resolveRates(
  loaded: readonly CurrencyRate[],
  published: readonly CurrencyRate[],
): ResolvedRates {
  const rates: CurrencyRate[] = [];
  const records: CurrencyRateFallbackRecord[] = [];
  for (const rate of loaded) {
    const subject = { kind: 'currency-rate-fallback', currencyId: rate.currencyId, league: rate.league } as const;
    if (rate.currencyId === DIVINE_CURRENCY_ID || isUsable(rate.rate)) {
      rates.push(rate);
      if (rate.currencyId !== DIVINE_CURRENCY_ID && isFloored(rate.rate)) {
        records.push({ ...subject, action: 'floored', fileRate: rate.rate });
      }
      continue;
    }
    const fileRate = Number.isFinite(rate.rate) ? { fileRate: rate.rate } : {};
    const lastGood = published.find(
      (candidate) =>
        candidate.currencyId === rate.currencyId && candidate.league === rate.league && isUsable(candidate.rate),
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
