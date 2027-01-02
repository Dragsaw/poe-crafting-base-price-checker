import type { DatasetEntry } from '@poe/contracts';

import type { Parsed } from '../load/artifacts';
import { relativeAge, utcDate } from '../shared/time';
import { NOT_COMMITTED_SUFFIX } from './trust-copy';

// Every figure is read as published (AD-27). A missing value is `undefined`, which the view prints as `unknown`.

type WeightsEnvelope = Parsed<'weights'>;
type SyncReport = Parsed<'syncReport'>;

/** One field of line one: its printed name and its value, or `undefined` for *unknown*. */
export interface WeightsFact {
  readonly name: 'producer' | 'generatedAt' | 'gamePatch';
  readonly value: string | undefined;
}

/** Line one, from the weights header as published (FR-10). An absent file leaves all three *unknown*. */
export function weightsFacts(weights: WeightsEnvelope | undefined): readonly [WeightsFact, WeightsFact, WeightsFact] {
  return [
    { name: 'producer', value: weights?.producer.id },
    { name: 'generatedAt', value: weights === undefined ? undefined : utcDate(weights.producer.generatedAt) },
    { name: 'gamePatch', value: weights?.gamePatch },
  ];
}

/** The instant of the newest price, or `undefined` with no sync report or no price (EXPERIENCE.md, *An age names its clock*). */
export function syncedAt(report: SyncReport | undefined, entries: readonly DatasetEntry[]): number | undefined {
  if (report === undefined) {
    return undefined;
  }
  // Instants, not strings: `…08Z` and `…08.500Z` sort wrongly as text.
  const instants = entries.flatMap(({ price }) => (price.state === 'priced' ? Date.parse(price.observation.observedAt) : []));
  return instants.length === 0 ? undefined : Math.max(...instants);
}

/** `Last synced`: the age of the newest price against the load's `now`. */
export function lastSynced(at: number | undefined, now: number): string | undefined {
  return at === undefined ? undefined : relativeAge(now - at);
}

/** The Tracked List edit date (FR-18): a bare UTC date, with the plain suffix for a `file-modified` clock. */
export interface TrackedListEdit {
  readonly date: string;
  readonly suffix: string;
}

export function trackedListEdit(report: SyncReport | undefined): TrackedListEdit | undefined {
  const edited = report?.figures.trackedListEditedAt;
  if (edited === undefined) {
    return undefined;
  }
  return { date: utcDate(edited.at), suffix: edited.source === 'file-modified' ? NOT_COMMITTED_SUFFIX : '' };
}
