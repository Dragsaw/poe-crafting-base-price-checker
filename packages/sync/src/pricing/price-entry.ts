/**
 * The pricing step: one Divine price per entry, one search, one fetch at most (FR-21, FR-23, AD-9).
 */

import { canonicalKey } from '@poe/contracts';
import type {
  ClockPort,
  CurrencyRate,
  DatasetEntry,
  LeagueId,
  PriceState,
  TrackedEntry,
  UnratedListingCurrencyRecord,
} from '@poe/contracts';
import { emptySearchInLeague } from '@poe/core';

import { markUnresolvable } from '../chunk/catalogue-check.ts';
import type { ChunkStep, StepResult } from '../chunk/run-chunk.ts';
import type { TradeClient } from '../trade/client.ts';
import { FETCH_LANE, SEARCH_LANE, tradeFetchUrl, tradeSearchUrl } from '../trade/endpoints.ts';
import { currentRates, DIVINE_CURRENCY_ID, meanOfFirstTwo, outputRate, roundPrice, toDivine } from './normalise.ts';
import { parseListings, parseSearchAnswer, sendLeg, yieldedWith } from './price-entry-leg.ts';
import type { Listing, SearchAnswer } from './price-entry-leg.ts';
import { buildSearchBody, UnknownClassBaseTypeError } from './search-body.ts';
import type { ItemTypes } from './search-body.ts';
import { UnexpectedTradeResponseError } from './unexpected-trade-response-error.ts';

export { UnexpectedTradeResponseError } from './unexpected-trade-response-error.ts';

/** AD-16: the cheapest ten result ids are fetched, never more. */
export const FETCH_LIMIT = 10;

export type RequestKind = 'search' | 'fetch';

/**
 * A 4xx other than 429: it ends the chunk, and AD-9 says what it costs the entry and the site.
 */
export class MalformedRequestError extends Error {
  readonly entryKey: string;
  readonly requestKind: RequestKind;
  readonly status: number;
  readonly entry: DatasetEntry;

  constructor(entryKey: string, requestKind: RequestKind, status: number, entry: DatasetEntry) {
    super(`${entryKey}: the trade ${requestKind} answered ${String(status)}; the chunk is aborted`);
    this.name = 'MalformedRequestError';
    this.entryKey = entryKey;
    this.requestKind = requestKind;
    this.status = status;
    this.entry = entry;
  }
}

/** The site refused the request, or gave an answer that `sync` cannot read (AD-9). */
export function isUnusableAnswer(error: unknown): error is MalformedRequestError | UnexpectedTradeResponseError {
  return error instanceof MalformedRequestError || error instanceof UnexpectedTradeResponseError;
}

export interface PricingStepOptions {
  readonly client: TradeClient;
  /** The active league (AD-19). The caller reads it; this module never does. */
  readonly league: LeagueId;
  /** The rates that the profile uses (AD-48); only the current ones price a listing. */
  readonly rates: readonly CurrencyRate[];
  readonly itemTypes: ItemTypes;
  /** The published entries, so an unanswered attempt keeps what was there. */
  readonly dataset: readonly DatasetEntry[];
  readonly clock: ClockPort;
  /** The page still shows these prices, so only a price of `league` replaces one (AD-9). */
  readonly keepsOtherLeaguePrices?: boolean;
}

/** What differs between the entry types that this step prices. */
export interface EntryPricing<Entry> {
  readonly keyOf: (entry: Entry) => string;
  readonly buildBody: (entry: Entry, itemTypes: ItemTypes) => object;
}

const CRAFTING_BASES_PRICING: EntryPricing<TrackedEntry> = { keyOf: canonicalKey, buildBody: buildSearchBody };

const NEVER_SYNCED: PriceState = { state: 'not-yet-synced', reason: 'never-synced' };

interface Priced {
  readonly price: PriceState;
  /** What the step reports beside the entry. */
  readonly report: Pick<Extract<StepResult, { kind: 'completed' }>, 'records' | 'hasNoReadableListing'>;
}

/** No listing had a currency, so a missing rate is not why the entry has no price (AD-9). */
function stateWithNoReadableListing(searched: PriceState): PriceState {
  return searched.state === 'not-yet-synced' && searched.reason === 'no-exchange-rate' ? NEVER_SYNCED : searched;
}

function isKept(price: PriceState, { league, keepsOtherLeaguePrices }: StepContext): boolean {
  return keepsOtherLeaguePrices && price.state === 'priced' && price.observation.league !== league;
}

function stateWithNoRate(searched: PriceState, context: StepContext): PriceState {
  return isKept(searched, context) ? searched : { state: 'not-yet-synced', reason: 'no-exchange-rate' };
}

/** A listing whose currency has no current rate counts as 0 divine and is reported (AD-20). */
function priceOf(listings: readonly Listing[], context: StepContext, observedAt: string, searched: PriceState): Priced {
  const { rates, league, countedAsZeroInChunk } = context;
  if (listings.length === 0) {
    return { price: stateWithNoReadableListing(searched), report: { hasNoReadableListing: true } };
  }
  const divine = rates.get(DIVINE_CURRENCY_ID);
  // No current divine rate means every rate is another league's (AD-19): pricing at 0 would wipe the board.
  if (divine === undefined) {
    return { price: stateWithNoRate(searched, context), report: {} };
  }
  const normalised: { readonly value: number; readonly rate: CurrencyRate | undefined }[] = [];
  const unrated = new Set<string>();
  for (const listing of listings) {
    const rate = rates.get(listing.currency);
    if (rate === undefined) {
      unrated.add(listing.currency);
      countedAsZeroInChunk.set(listing.currency, (countedAsZeroInChunk.get(listing.currency) ?? 0) + 1);
    }
    normalised.push({ value: rate === undefined ? 0 : toDivine(listing.amount, rate), rate });
  }
  // A repeat record replaces the last, so each carries the chunk's running total.
  const records = [...unrated].map(
    (currencyId): UnratedListingCurrencyRecord => ({
      kind: 'unrated-listing-currency',
      currencyId,
      league,
      listingsCountedAsZero: countedAsZeroInChunk.get(currencyId) ?? 0,
    }),
  );
  // The trade sort is per listing currency (GM-35), so the sample is ordered by divine value here (AD-16).
  const priced = normalised.toSorted((a, b) => a.value - b.value).slice(0, 2);
  const exchange = priced.find(({ rate }) => rate !== undefined && rate.currencyId !== DIVINE_CURRENCY_ID)?.rate ?? divine;
  return {
    price: {
      state: 'priced',
      observation: {
        league,
        observedAt,
        priceDivine: roundPrice(meanOfFirstTwo(priced.map((listing) => listing.value))),
        sampleSize: normalised.length,
        exchangeObservation: outputRate(exchange),
      },
    },
    report: records.length > 0 ? { records } : {},
  };
}

interface StepContext {
  readonly client: TradeClient;
  readonly league: LeagueId;
  readonly itemTypes: ItemTypes;
  readonly clock: ClockPort;
  readonly rates: ReadonlyMap<string, CurrencyRate>;
  readonly published: ReadonlyMap<string, DatasetEntry>;
  /** Listings counted as 0 per unrated currency so far in this chunk. */
  readonly countedAsZeroInChunk: Map<string, number>;
  readonly keepsOtherLeaguePrices: boolean;
}

type Yielded = Extract<StepResult, { kind: 'yielded' }>;

type AttemptedEntry = DatasetEntry & Required<Pick<DatasetEntry, 'lastAttemptedAt'>>;

interface Searched {
  readonly kind: 'searched';
  readonly answer: SearchAnswer;
  readonly entry: DatasetEntry;
  readonly remaining: number | undefined;
}

interface Fetched {
  readonly kind: 'fetched';
  readonly listings: readonly Listing[];
  readonly remaining: number | undefined;
}

type BuiltSearch =
  | { readonly kind: 'body'; readonly body: string }
  | { readonly kind: 'unresolvable'; readonly error: UnknownClassBaseTypeError };

// Built first: a jewel-arm miss is decided before any request.
function serialisedSearch<Entry>(tracked: Entry, itemTypes: ItemTypes, pricing: EntryPricing<Entry>): BuiltSearch {
  try {
    return { kind: 'body', body: JSON.stringify(pricing.buildBody(tracked, itemTypes)) };
  } catch (error) {
    if (error instanceof UnknownClassBaseTypeError) {
      return { kind: 'unresolvable', error };
    }
    throw error;
  }
}

// AD-25: the entry is marked and reported, no search is issued, and the chunk continues.
function unresolvableStep(
  error: UnknownClassBaseTypeError,
  entryKey: string,
  published: ReadonlyMap<string, DatasetEntry>,
): StepResult {
  return {
    kind: 'completed',
    entry: markUnresolvable(entryKey, published.get(entryKey)),
    records: [
      {
        kind: 'unresolvable',
        entryKey,
        identifier: error.baseTypeId,
        identifierKind: 'baseTypeId',
      },
    ],
  };
}

/** The state until a fetch gives a price: found items disprove `no-listings` and `unresolvable` (AD-9). */
function stateAfterSearch(entry: DatasetEntry, league: LeagueId): PriceState {
  const price = emptySearchInLeague(entry, league);
  return price.state === 'no-listings' || price.state === 'unresolvable' ? NEVER_SYNCED : price;
}

async function runSearch(
  context: StepContext,
  entryKey: string,
  body: string,
  stamped: AttemptedEntry,
): Promise<Searched | Yielded> {
  const { client, league } = context;
  const search = await sendLeg(() =>
    // Cookie-eligible: the first search carries the session cookie and settles its state (AD-30).
    client.send({ method: 'POST', url: tradeSearchUrl(league), body, lane: SEARCH_LANE, cookieEligible: true }),
  );
  if (search.kind === 'yield') {
    return yieldedWith(search, stamped);
  }
  if (search.kind === 'malformed') {
    throw new MalformedRequestError(entryKey, 'search', search.status, stamped);
  }
  const answer = parseSearchAnswer(search.result.response.body);
  if (answer === undefined) {
    throw new UnexpectedTradeResponseError(entryKey, 'search', 'no top-level `id` and `result`', stamped);
  }
  // Each field is named, so an earlier `lastSearchEmpty` does not outlive its search (AD-9).
  const entry: DatasetEntry = {
    entryKey,
    price: stateAfterSearch(stamped, league),
    lastAttemptedAt: stamped.lastAttemptedAt,
    lastSearchId: answer.id,
    lastSearchLeague: league,
  };
  return { kind: 'searched', answer, entry, remaining: search.result.remaining };
}

async function runFetch(
  context: StepContext,
  entryKey: string,
  answer: SearchAnswer,
  searched: DatasetEntry,
): Promise<Fetched | Yielded> {
  const ids = answer.result.slice(0, FETCH_LIMIT);
  const fetched = await sendLeg(() =>
    context.client.send({ method: 'GET', url: tradeFetchUrl(ids, answer.id), lane: FETCH_LANE, cookieEligible: true }),
  );
  // The unit is the request (AD-9): a fetch that yields or answers 4xx keeps
  // the answered search's fields and its `stateAfterSearch`.
  if (fetched.kind === 'yield') {
    return yieldedWith(fetched, searched);
  }
  if (fetched.kind === 'malformed') {
    throw new MalformedRequestError(entryKey, 'fetch', fetched.status, searched);
  }
  const listings = parseListings(fetched.result.response.body);
  if (listings === undefined) {
    throw new UnexpectedTradeResponseError(entryKey, 'fetch', 'no top-level `result` array', searched);
  }
  return { kind: 'fetched', listings, remaining: fetched.result.remaining };
}

async function priceEntry<Entry>(
  context: StepContext,
  pricing: EntryPricing<Entry>,
  tracked: Entry,
): Promise<StepResult> {
  const { clock, published } = context;
  const entryKey = pricing.keyOf(tracked);
  const built = serialisedSearch(tracked, context.itemTypes, pricing);
  if (built.kind === 'unresolvable') {
    return unresolvableStep(built.error, entryKey, published);
  }
  const before: DatasetEntry = published.get(entryKey) ?? { entryKey, price: NEVER_SYNCED };

  const attemptedAt = clock.now();
  const stamped: AttemptedEntry = { ...before, lastAttemptedAt: attemptedAt };

  const search = await runSearch(context, entryKey, built.body, stamped);
  if (search.kind === 'yielded') {
    return search;
  }
  const { answer, entry: searched, remaining: searchRemaining } = search;
  if (answer.result.length === 0) {
    return {
      kind: 'completed',
      entry: isKept(searched.price, context) ? { ...searched, lastSearchEmpty: true } : { ...searched, price: { state: 'no-listings' } },
      ...(searchRemaining !== undefined && { searchRemaining }),
    };
  }

  const fetch = await runFetch(context, entryKey, answer, searched);
  if (fetch.kind === 'yielded') {
    return fetch;
  }
  const { listings, remaining: fetchRemaining } = fetch;
  const { price, report } = priceOf(listings, context, attemptedAt, searched.price);
  return {
    kind: 'completed',
    entry: { ...searched, price },
    ...report,
    ...(searchRemaining !== undefined && { searchRemaining }),
    ...(fetchRemaining !== undefined && { fetchRemaining }),
  };
}

/** Without `pricing` the step prices the crafting bases; another entry type has to bring its own. */
export function createPricingStep(options: PricingStepOptions): ChunkStep;
export function createPricingStep<Entry>(options: PricingStepOptions, pricing: EntryPricing<Entry>): ChunkStep<Entry>;
export function createPricingStep(
  options: PricingStepOptions,
  pricing: EntryPricing<TrackedEntry> = CRAFTING_BASES_PRICING,
): ChunkStep {
  const { client, league, itemTypes, clock } = options;
  const context: StepContext = {
    client,
    league,
    itemTypes,
    clock,
    rates: currentRates(options.rates, league),
    published: new Map(options.dataset.map((entry) => [entry.entryKey, entry])),
    countedAsZeroInChunk: new Map(),
    keepsOtherLeaguePrices: options.keepsOtherLeaguePrices === true,
  };
  return (tracked) => priceEntry(context, pricing, tracked);
}
