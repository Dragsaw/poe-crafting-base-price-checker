import type { z } from 'zod';

import { rareJewelCanonicalKey } from './canonical-key.ts';
import { rareJewelStatSlots } from './stat-slot.ts';
import type { RareJewelStatSlots } from './stat-slot.ts';
import type { RareJewelArchetype, RareJewelTrackedEntry } from './tracked-file.ts';

type Archetypes = readonly RareJewelArchetype[];
type Entries = readonly RareJewelTrackedEntry[];

function checkArchetypeIds(archetypes: Archetypes, context: z.RefinementCtx): void {
  const firstIndexById = new Map<string, number>();
  for (const [index, { id }] of archetypes.entries()) {
    const first = firstIndexById.get(id);
    if (first === undefined) {
      firstIndexById.set(id, index);
      continue;
    }
    context.addIssue({
      code: 'custom',
      path: ['archetypes', index, 'id'],
      message: `archetype id ${id} repeats archetypes.${String(first)}; an id may appear once`,
    });
  }
}

/** Read across archetypes: two pools of one jewel type can disagree on the slot of a stat. */
function checkOneSlotPerStat(archetypes: Archetypes, context: z.RefinementCtx): void {
  const jewelTypes = new Set(archetypes.map((archetype) => archetype.jewelType));
  for (const jewelType of jewelTypes) {
    const ofType = archetypes.filter((archetype) => archetype.jewelType === jewelType);
    const suffixes = new Set(ofType.flatMap((archetype) => archetype.suffixStatIds));
    const both = new Set(ofType.flatMap((archetype) => archetype.prefixStatIds).filter((statId) => suffixes.has(statId)));
    for (const statId of both) {
      context.addIssue({
        code: 'custom',
        path: ['archetypes'],
        message: `statId ${statId} is in a prefix pool and in a suffix pool of ${jewelType}; a stat has one slot in one jewel type`,
      });
    }
  }
}

function checkUniqueKeys(entries: Entries, context: z.RefinementCtx): void {
  const firstIndexByKey = new Map<string, number>();
  for (const [index, entry] of entries.entries()) {
    const key = rareJewelCanonicalKey(entry);
    const first = firstIndexByKey.get(key);
    if (first === undefined) {
      firstIndexByKey.set(key, index);
      continue;
    }
    context.addIssue({
      code: 'custom',
      path: ['entries', index],
      message: `canonical key ${key} repeats entries.${String(first)}; a key may appear once in the tracked list`,
    });
  }
}

/** What is wrong with one tag of an entry, or `undefined`. */
function tagProblem(tag: string, entry: RareJewelTrackedEntry, archetype: RareJewelArchetype | undefined): string | undefined {
  if (archetype === undefined) {
    return `tag ${tag} names no archetype of this file`;
  }
  if (archetype.jewelType !== entry.jewelType) {
    return `tag ${tag} is an archetype of ${archetype.jewelType}, not of ${entry.jewelType}`;
  }
  const pool = new Set([...archetype.prefixStatIds, ...archetype.suffixStatIds]);
  const outside = entry.statIds.filter((statId) => !pool.has(statId));
  return outside.length === 0 ? undefined : `${outside.join(', ')} is outside the pools of tag ${tag}`;
}

function checkTags(entries: Entries, archetypes: Archetypes, context: z.RefinementCtx): void {
  const byId = new Map(archetypes.map((archetype) => [archetype.id, archetype]));
  for (const [index, entry] of entries.entries()) {
    for (const [tagIndex, tag] of entry.archetypeTags.entries()) {
      const problem = tagProblem(tag, entry, byId.get(tag));
      if (problem !== undefined) {
        context.addIssue({
          code: 'custom',
          path: ['entries', index, 'archetypeTags', tagIndex],
          message: `entry ${rareJewelCanonicalKey(entry)}: ${problem}`,
        });
      }
    }
  }
}

function checkSplits(entries: Entries, slotOf: RareJewelStatSlots, context: z.RefinementCtx): void {
  for (const [index, entry] of entries.entries()) {
    const slots = entry.statIds.map((statId) => slotOf(entry.jewelType, statId));
    // A stat without one slot is already the fault of another check.
    if (slots.includes(undefined)) {
      continue;
    }
    const prefixes = slots.filter((slot) => slot === 'prefix').length;
    const found = `${String(prefixes)}P+${String(slots.length - prefixes)}S`;
    if (found !== entry.split) {
      context.addIssue({
        code: 'custom',
        path: ['entries', index, 'split'],
        message: `entry ${rareJewelCanonicalKey(entry)}: split ${entry.split} disagrees with the archetype pools, which give ${found}`,
      });
    }
  }
}

/** The refusals that need the whole file (AD-47). */
export function checkRareJewelTrackedFile(
  { archetypes, entries }: { readonly archetypes: Archetypes; readonly entries: Entries },
  context: z.RefinementCtx,
): void {
  checkArchetypeIds(archetypes, context);
  checkOneSlotPerStat(archetypes, context);
  checkUniqueKeys(entries, context);
  checkTags(entries, archetypes, context);
  checkSplits(entries, rareJewelStatSlots(archetypes), context);
}
