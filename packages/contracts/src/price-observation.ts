import { z } from 'zod';

import { CurrencyRateSchema } from './currency-rate.ts';
import { DivineAmountSchema, IsoTimestampSchema, LeagueIdSchema } from './primitives.ts';

/** Exists only where there is an observation (AD-9); `strictObject` keeps attempt fields off it. */
export const PriceObservationSchema = z
  .strictObject({
    league: LeagueIdSchema.describe(
      'The league the observation was made in. `core` refuses an observation whose league is not the active one (AD-19).',
    ),
    observedAt: IsoTimestampSchema.describe('When the observation was made.'),
    priceDivine: DivineAmountSchema.describe(
      'The price estimate from the two cheapest listings fetched, normalised to divine; a listing whose currency has no current rate counts as 0 (AD-16, AD-20).',
    ),
    sampleSize: z
      .int()
      .min(1)
      .describe(
        'The number of readable listings fetched, not the number requested; a listing whose currency has no current rate is counted (AD-20). Fewer than 10 is valid and records the true count; zero gives no observation, and AD-9 gives the state (AD-16).',
      ),
    exchangeObservation: CurrencyRateSchema.describe(
      'The exchange observation used to normalise this price — rate, source, league and timestamp. It participates in AD-10’s propagation like any other input (AD-20).',
    ),
  })
  .describe(
    'An observed price, normalised to divine. Every price in the system is an ASKING price; the system never observes a sale (AD-12).',
  );

export type PriceObservation = z.infer<typeof PriceObservationSchema>;
