import { readFileSync } from 'node:fs';

import { CAPTURED_LEAGUE } from './captured-fixtures.ts';

interface CapturedListing {
  readonly listing: { readonly price: { readonly amount: number; readonly currency: string } };
}

export function readCapture(leg: 'search' | 'fetch'): unknown {
  const url = new URL(`../../../../fixtures/trade-rare-jewel-exact3-${leg}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8'));
}

/**
 * The observation that the fetch capture gives at `rates`, so that a new capture needs no edit of a
 * test. Its own arithmetic on purpose: the pricing code must not check itself (AD-16, AD-20).
 */
export function capturedObservation(rates: readonly { readonly currencyId: string; readonly rate: number }[]) {
  const rateOf = new Map(rates.map(({ currencyId, rate }) => [currencyId, rate]));
  const { result } = readCapture('fetch') as { result: CapturedListing[] };
  const listings = result
    .map(({ listing: { price } }) => ({ ...price, divine: price.amount * (rateOf.get(price.currency) ?? 0) }))
    .toSorted((left, right) => left.divine - right.divine);
  const cheapest = listings.slice(0, 2);
  const mean = cheapest.reduce((sum, { divine }) => sum + divine, 0) / cheapest.length;
  return {
    league: CAPTURED_LEAGUE,
    sampleSize: listings.length,
    // Four decimals, and never 0, as the dataset publishes it.
    priceDivine: Math.max(Math.round(mean * 10_000) / 10_000, 0.0001),
    /** The currency whose rate the price names. */
    currencyId: listings.find(({ currency }) => currency !== 'divine' && rateOf.has(currency))?.currency ?? 'divine',
  };
}
