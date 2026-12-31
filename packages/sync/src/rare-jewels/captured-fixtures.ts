/** The two exact-three captures, served under the digest names of their real requests (`fixtures/README.md`). */

import { readFile } from 'node:fs/promises';
import nodePath from 'node:path';

import type { LeagueId, RareJewelTrackedEntry } from '@poe/contracts';

import { pricingFixtureName } from '../pricing/fixture-names.ts';
import type { PricingFixtures } from '../pricing/fixture-port.ts';
import { parseSearchAnswer } from '../pricing/price-entry-leg.ts';
import { FETCH_LIMIT } from '../pricing/price-entry.ts';
import { tradeFetchUrl, tradeSearchUrl } from '../trade/endpoints.ts';
import { buildRareJewelSearchBody } from './search-body.ts';

type Triple = Pick<RareJewelTrackedEntry, 'jewelType' | 'statIds'>;

const SEARCH_FILE = 'trade-rare-jewel-exact3-search.json';
const FETCH_FILE = 'trade-rare-jewel-exact3-fetch.json';

/** Facts of the two files, not settings: they change only with a new capture. */
export const CAPTURED_LEAGUE = 'Conquerors of Wraeclast';
export const CAPTURED_TRIPLE: Triple = {
  jewelType: 'Sapphire',
  statIds: ['explicit.stat_2482852589', 'explicit.stat_2974417149', 'explicit.stat_3556824919'],
};

/** A literal, so a changed search body finds no capture instead of the price of the old search. */
export const CAPTURED_SEARCH_NAME = 'trade-search-b3a3f9811e4fd6bc';

/** The name of the fixture that answers the pricing search of `triple`. */
export function rareJewelSearchFixtureName(triple: Triple, league: LeagueId): string {
  return pricingFixtureName({
    method: 'POST',
    url: tradeSearchUrl(league),
    body: JSON.stringify(buildRareJewelSearchBody(triple)),
  });
}

/** Digest name and body of each capture. Only the rare-jewels dry run reads them. */
export async function readCapturedFixtures(directory: string): Promise<PricingFixtures> {
  const search = await readFile(nodePath.join(directory, SEARCH_FILE), { encoding: 'utf8' });
  const fetched = await readFile(nodePath.join(directory, FETCH_FILE), { encoding: 'utf8' });
  const answer = parseSearchAnswer(search);
  if (answer === undefined) {
    throw new Error(`${SEARCH_FILE}: not a search answer`);
  }
  const url = tradeFetchUrl(answer.result.slice(0, FETCH_LIMIT), answer.id);
  return new Map([
    [CAPTURED_SEARCH_NAME, search],
    [pricingFixtureName({ method: 'GET', url }), fetched],
  ]);
}
