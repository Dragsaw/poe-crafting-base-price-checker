import { canonicalKey, type PriceObservation } from '@poe/contracts';

import { JOINER } from '../shared/text';
import { utcDate } from '../shared/time';
import type { ArtifactSet } from './artifacts';

/** The one league Crafting Bases shows (AD-19). */
export interface ShownLeague {
  readonly league: string;
  /** The `observedAt` of the newest old price, or `undefined` when no frozen label shows. */
  readonly frozenAt: string | undefined;
}

type LeagueInputs = Pick<ArtifactSet, 'config' | 'dataset' | 'tracked'>;

function countedObservations({ dataset, tracked }: LeagueInputs): PriceObservation[] {
  const byKey = new Map(dataset.entries.map((entry) => [entry.entryKey, entry.price]));
  return tracked.entries.flatMap((entry) => {
    const price = entry.status === 'pruned' ? undefined : byKey.get(canonicalKey(entry));
    return price?.state === 'priced' ? [price.observation] : [];
  });
}

/** The active league, unless only earlier leagues have a price: then the league of the newest one (FR-31, AD-19). */
export function shownLeague(set: LeagueInputs): ShownLeague {
  const active = { league: set.config.league, frozenAt: undefined };
  let newest: PriceObservation | undefined;
  for (const observation of countedObservations(set)) {
    if (observation.league === active.league) {
      return active;
    }
    // Instants, not strings: `…08Z` and `…08.500Z` sort wrongly as text.
    if (newest === undefined || Date.parse(observation.observedAt) > Date.parse(newest.observedAt)) {
      newest = observation;
    }
  }
  return newest === undefined ? active : { league: newest.league, frozenAt: newest.observedAt };
}

/** The league row's text: the league, or the frozen label of state 51 (EXPERIENCE.md, *Rare Jewels mode*, *Strings*). */
export function leagueRowText({ league, frozenAt }: ShownLeague): string {
  return frozenAt === undefined ? league : ['Frozen prices', league, utcDate(frozenAt)].join(JOINER);
}

/** State 51's statement (EXPERIENCE.md, *Rare Jewels mode*, *Strings*), or `undefined` when no old prices show. */
export function frozenStatement({ league, frozenAt }: ShownLeague, activeLeague: string): string | undefined {
  return frozenAt === undefined ? undefined : `No prices from ${activeLeague} yet. These are the last prices from ${league}.`;
}
