import { canonicalKey } from '@poe/contracts';
import type { DatasetEntry, PriceObservation, PriceState, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { counts, priceCounting, structuralCounting } from './counts.ts';

const LEAGUE = 'Forbidden Rites';
const OLD_LEAGUE = 'Standard Rites';
const THRESHOLD = 0.25;
const RULES = { activeLeague: LEAGUE, threshold: THRESHOLD };

const ENTRY: TrackedEntry = {
  kind: 'crafted',
  categoryId: 'accessory.amulet',
  className: 'Amulets',
  itemLevelMin: 54,
  prefix: { kind: 'valueless', statId: 'explicit.stat_1' },
  suffix: { kind: 'valueless', statId: 'explicit.stat_2' },
  status: 'active',
};
const PRUNED: TrackedEntry = { ...ENTRY, status: 'pruned', prunedReason: 'no market' };
const HIGH_FLOOR: TrackedEntry = { ...ENTRY, itemLevelMin: 82 };

function observation(priceDivine: number, league = LEAGUE): PriceObservation {
  return {
    league,
    observedAt: '2026-09-26T10:00:00Z',
    priceDivine,
    sampleSize: 10,
    exchangeObservation: { currencyId: 'exalted', rate: 0.0042, source: 'in-game exchange, by hand', league, asOf: '2026-09-25T08:00:00Z' },
  };
}

const published = (price: PriceState, entry: TrackedEntry = ENTRY): DatasetEntry => ({ entryKey: canonicalKey(entry), price });
const priced = (priceDivine: number, league = LEAGUE): DatasetEntry => published({ state: 'priced', observation: observation(priceDivine, league) });

describe('counts (E02-REQ-14)', () => {
  it('counts a non-pruned entry priced in the league at the threshold and over it, with its observation', () => {
    expect(counts(ENTRY, priced(THRESHOLD), RULES)).toEqual({ counts: true, observation: observation(THRESHOLD) });
    expect(counts(ENTRY, priced(1), RULES)).toEqual({ counts: true, observation: observation(1) });
  });

  it('does not count a pruned entry, whatever its price', () => {
    expect(counts(PRUNED, priced(5), RULES)).toEqual({ counts: false, reason: 'pruned' });
    expect(counts(PRUNED, undefined, RULES)).toEqual({ counts: false, reason: 'pruned' });
  });

  it('keeps the observation of a price under the threshold', () => {
    expect(counts(ENTRY, priced(0.24), RULES)).toEqual({ counts: false, reason: 'under-threshold', observation: observation(0.24) });
  });

  it('gives no-price for no dataset entry, not-yet-synced, no-listings and unresolvable', () => {
    expect(counts(ENTRY, undefined, RULES)).toEqual({
      counts: false,
      reason: 'no-price',
      price: { state: 'not-yet-synced', reason: 'never-synced' },
    });
    const states: PriceState[] = [
      { state: 'not-yet-synced', reason: 'never-synced' },
      { state: 'not-yet-synced', reason: 'no-exchange-rate' },
      { state: 'no-listings' },
      { state: 'unresolvable' },
    ];
    for (const price of states) {
      expect(counts(ENTRY, published(price), RULES)).toEqual({ counts: false, reason: 'no-price', price });
    }
  });

  it('gives no-price for a stored league-mismatch: it holds no price (OQ-45)', () => {
    const price: PriceState = { state: 'not-yet-synced', reason: 'league-mismatch' };
    expect(counts(ENTRY, published(price), RULES)).toEqual({ counts: false, reason: 'no-price', price });
  });

  it('gives other-league for a priced observation from another league', () => {
    expect(counts(ENTRY, priced(5, OLD_LEAGUE), RULES)).toEqual({
      counts: false,
      reason: 'other-league',
      price: { state: 'not-yet-synced', reason: 'league-mismatch' },
    });
  });

  it('gives no-price for an other-league price after an empty search in the league (AD-9)', () => {
    const marked = { ...priced(5, OLD_LEAGUE), lastSearchId: 'empty', lastSearchLeague: LEAGUE, lastSearchEmpty: true } as const;
    expect(counts(ENTRY, marked, RULES)).toEqual({ counts: false, reason: 'no-price', price: { state: 'no-listings' } });
  });

  it('gives other-league for an other-league price that is also under the threshold', () => {
    expect(counts(ENTRY, priced(0.1, OLD_LEAGUE), RULES)).toEqual({
      counts: false,
      reason: 'other-league',
      price: { state: 'not-yet-synced', reason: 'league-mismatch' },
    });
  });

  it('applies the Crafting Item Level cap only with the option', () => {
    const over = published({ state: 'priced', observation: observation(1) }, HIGH_FLOOR);
    expect(counts(HIGH_FLOOR, over, RULES)).toEqual({ counts: true, observation: observation(1) });
    expect(counts(HIGH_FLOOR, over, { ...RULES, craftingItemLevel: 79 })).toEqual({ counts: false, reason: 'over-cap' });
    expect(counts(HIGH_FLOOR, over, { ...RULES, craftingItemLevel: 82 })).toEqual({ counts: true, observation: observation(1) });
  });

  it('checks pruned before the cap, and the cap before the price', () => {
    const prunedHigh: TrackedEntry = { ...PRUNED, itemLevelMin: 82 };
    expect(counts(prunedHigh, priced(1), { ...RULES, craftingItemLevel: 79 })).toEqual({ counts: false, reason: 'pruned' });
    expect(counts(HIGH_FLOOR, undefined, { ...RULES, craftingItemLevel: 79 })).toEqual({ counts: false, reason: 'over-cap' });
  });
});

describe('the two steps called directly', () => {
  it('structuralCounting with no options applies no cap, and gives pruned', () => {
    expect(structuralCounting(HIGH_FLOOR)).toEqual({ counts: true });
    expect(structuralCounting(PRUNED)).toEqual({ counts: false, reason: 'pruned' });
  });

  it('priceCounting gives under-threshold with the observation', () => {
    expect(priceCounting(priced(0.24), RULES)).toEqual({ counts: false, reason: 'under-threshold', observation: observation(0.24) });
  });
});
