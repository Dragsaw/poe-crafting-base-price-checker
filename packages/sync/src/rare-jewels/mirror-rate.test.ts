import { createFakeHttpPort, DatasetFileSchema, SUPPORTED_SCHEMA_VERSION, SyncReportFileSchema } from '@poe/contracts';
import type { CurrencyRate, HttpResponse } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { CURRENCIES_PATH } from '../pricing/load-currencies.ts';
import { listings, ok } from '../pricing/price-entry.test-support.ts';
import { syncCommand } from '../sync-batch.ts';
import { dependenciesFor, LEAGUE } from '../sync-batch/test-support.ts';
import { tradeFetchUrl } from '../trade/endpoints.ts';
import type { SyncProfileName } from './profile-selection.ts';
import { CRAFTING_PATHS, environmentFor, RARE_PATHS } from './test-support.ts';
import { A, PRICED_ANSWERS, RARE_SEEDS, rareBatch, rareTrackedText } from './triples.test-support.ts';

const MIRROR_RATE = 5370;

const rate = (currencyId: string, value: number): CurrencyRate => ({
  currencyId,
  rate: value,
  source: 'measured',
  league: LEAGUE,
  asOf: '2026-09-26T00:00:00Z',
});

/** The file always rates divine; `mirror` is absent when no rate is given. */
const currenciesSeed = (mirrorRate?: number) => ({
  [CURRENCIES_PATH]: {
    contents: JSON.stringify({
      schemaVersion: SUPPORTED_SCHEMA_VERSION,
      rates: [rate('divine', 1), ...(mirrorRate === undefined ? [] : [rate('mirror', mirrorRate)])],
    }),
  },
});

/** The one search finds one listing in `currency` and one at 1 divine. */
const answersWith = (currency: string): Readonly<Record<string, HttpResponse>> => ({
  ...PRICED_ANSWERS,
  [`GET ${tradeFetchUrl(['L1'], 'S0')}`]: ok(listings([[1, currency], [1, 'divine']])),
});

function batchFor(name: SyncProfileName, currency: string, mirrorRate?: number) {
  const seeded = currenciesSeed(mirrorRate);
  const answers = answersWith(currency);
  if (name === 'rare-jewels') {
    return rareBatch({ seeded: { ...RARE_SEEDS, [RARE_PATHS.tracked]: { contents: rareTrackedText([A]) }, ...seeded }, answers });
  }
  const built = dependenciesFor(LEAGUE, { env: environmentFor(name), seeded });
  return { ...built, run: () => syncCommand({ ...built.deps, http: createFakeHttpPort(answers) }) };
}

/** One whole `sync:batch` of one entry, with the two output files as text. */
async function published(name: SyncProfileName, currency: string, mirrorRate?: number) {
  const { fs, run } = batchFor(name, currency, mirrorRate);
  expect(await run()).toBe(0);
  const paths = name === 'rare-jewels' ? RARE_PATHS : CRAFTING_PATHS;
  const texts = { dataset: await fs.readTextFile(paths.dataset), report: await fs.readTextFile(paths.report) };
  const { entries, currencyRates } = DatasetFileSchema.parse(JSON.parse(texts.dataset ?? ''));
  const { records } = SyncReportFileSchema.parse(JSON.parse(texts.report ?? ''));
  return { texts, prices: entries.map(({ price }) => price), currencyRates, records };
}

const pricedAt = (priceDivine: number) => [expect.objectContaining({ state: 'priced', observation: expect.objectContaining({ priceDivine, sampleSize: 2 }) as unknown }) as unknown];
const countedAsZero = (currencyId: string) => ({ kind: 'unrated-listing-currency', currencyId, league: LEAGUE, listingsCountedAsZero: 1 });

describe('the mirror rate (AD-48, OQ-54)', () => {
  it('converts a Mirror listing of a rare jewel, and publishes the rate (E04-REQ-12, INV-6)', async () => {
    const { prices, currencyRates, records } = await published('rare-jewels', 'mirror', MIRROR_RATE);
    expect(prices).toEqual(pricedAt((MIRROR_RATE + 1) / 2));
    expect(currencyRates).toEqual([rate('divine', 1), rate('mirror', MIRROR_RATE)]);
    expect(records.filter(({ kind }) => kind === 'unrated-listing-currency')).toEqual([]);
  });

  it.each([
    ['a usable rate', MIRROR_RATE],
    ['a rate that would publish at the minimum, with a report record', 0.00004],
  ])('changes no byte of a crafting-bases run: %s (E04-REQ-12, INV-15)', async (_label, mirrorRate) => {
    const without = await published('crafting-bases', 'mirror');
    const withRate = await published('crafting-bases', 'mirror', mirrorRate);
    expect(withRate.texts).toEqual(without.texts);
    expect(withRate.prices).toEqual(pricedAt(0.5));
    expect(withRate.currencyRates).toEqual([rate('divine', 1)]);
    expect(withRate.records).toContainEqual(countedAsZero('mirror'));
    expect(withRate.records.map(({ kind }) => kind)).not.toContain('currency-rate-fallback');
  });

  it.each(['rare-jewels', 'crafting-bases'] as const)('counts another currency with no rate as 0 under %s (E04-REQ-12)', async (name) => {
    const { prices, records } = await published(name, 'annul', MIRROR_RATE);
    expect(prices).toEqual(pricedAt(0.5));
    expect(records).toContainEqual(countedAsZero('annul'));
  });
});
