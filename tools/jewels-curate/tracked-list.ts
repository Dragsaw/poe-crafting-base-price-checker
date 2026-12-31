import { compareByCodeUnit, RARE_JEWELS_TRACKED_SCHEMA_VERSION, rareJewelCanonicalKey, RareJewelTrackedFileSchema } from '@poe/contracts';
import type { RareJewelArchetype, RareJewelTrackedEntry, RareJewelTrackedFile } from '@poe/contracts';

import { type Candidate, trackedEntryOf } from './candidates.ts';
import type { Decisions } from './decision.ts';

/** The list file of a finished run, and its difference to the committed list (AD-52, *Output*). */

/** Throws on a candidate without a decision and on a file that AD-47 refuses: both are defects of this tool. */
export function buildList(archetypes: readonly RareJewelArchetype[], candidates: readonly Candidate[], decisions: Decisions): RareJewelTrackedFile {
  const entries = candidates.map((candidate) => {
    const decision = decisions.get(candidate.key);
    if (decision === undefined) {
      throw new Error(`no decision for ${candidate.key}`);
    }
    return trackedEntryOf(candidate, decision.status === 'pruned' ? decision.reason : undefined);
  });
  return RareJewelTrackedFileSchema.parse({ schemaVersion: RARE_JEWELS_TRACKED_SCHEMA_VERSION, archetypes, entries });
}

export const serialiseList = (file: RareJewelTrackedFile): string => `${JSON.stringify(file, undefined, 2)}\n`;

/** Everything of an entry that is outside its key. */
const stateText = ({ split, status, prunedReason, archetypeTags }: RareJewelTrackedEntry): string =>
  [split, status, ...(prunedReason === undefined ? [] : [`(${prunedReason})`]), `[${archetypeTags.join(', ')}]`].join(' ');

const byKey = (entries: readonly RareJewelTrackedEntry[]): Map<string, RareJewelTrackedEntry> =>
  new Map(entries.map((entry) => [rareJewelCanonicalKey(entry), entry]));

const section = (title: string, lines: readonly string[]): string =>
  [`${title}: ${String(lines.length)}`, ...lines.toSorted(compareByCodeUnit), ''].join('\n');

export function describeDifference(before: readonly RareJewelTrackedEntry[], after: readonly RareJewelTrackedEntry[]): string {
  const old = byKey(before);
  const current = byKey(after);
  const added = [...current].filter(([key]) => !old.has(key)).map(([key, entry]) => `+ ${key} ${stateText(entry)}`);
  const removed = [...old].filter(([key]) => !current.has(key)).map(([key, entry]) => `- ${key} ${stateText(entry)}`);
  const changed: string[] = [];
  for (const [key, entry] of current) {
    const previous = old.get(key);
    if (previous !== undefined && stateText(previous) !== stateText(entry)) {
      changed.push(`~ ${key} ${stateText(previous)} -> ${stateText(entry)}`);
    }
  }
  return [section('added', added), section('removed', removed), section('changed', changed)].join('');
}
