import type { StatCatalogue, StatId } from '@poe/contracts';

/** `explicit` stat text to every `statId` that spells it; a text can be shared (AD-38). */
export type StatIndex = ReadonlyMap<string, readonly StatId[]>;

/** Built once per Local Data swap, never on a tap (AD-36, AD-39). */
export function buildStatIndex(catalogue: StatCatalogue): StatIndex {
  const index = new Map<string, StatId[]>();
  for (const group of catalogue.result) {
    if (group.id !== 'explicit') {
      continue;
    }
    for (const entry of group.entries) {
      const ids = index.get(entry.text);
      if (ids === undefined) {
        index.set(entry.text, [entry.id]);
      } else {
        ids.push(entry.id);
      }
    }
  }
  return index;
}
