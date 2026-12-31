import { z } from 'zod';

import { compareByCodeUnit } from '../canonical-key.ts';
import { StatIdSchema } from '../modifier-reference.ts';
import { SchemaVersionSchema } from '../schema-version.ts';
import { CurationStatusSchema, PrunedReasonSchema } from '../tracked-entry.ts';
import { checkRareJewelTrackedFile } from './tracked-file-checks.ts';

/** `data/rare-jewels/tracked.json`: the format and the load refusals (AD-47). */

export const RARE_JEWELS_TRACKED_SCHEMA_VERSION = '1.0.0';

export const RareJewelTypeSchema = z.enum(['Ruby', 'Emerald', 'Sapphire']);

export const RareJewelSplitSchema = z
  .enum(['2P+1S', '1P+2S'])
  .describe('Prefixes and suffixes of a jewel with exactly three modifiers (GM-67).');

export const RareJewelStatusSchema = CurationStatusSchema.exclude(['pinned']);

export const RareJewelArchetypeSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  jewelType: RareJewelTypeSchema,
  summary: z.string(),
  prefixStatIds: z.array(StatIdSchema),
  suffixStatIds: z.array(StatIdSchema),
});

/** Refused, never sorted on parse: a load does not repair the file (AD-47). */
function checkSortedSet(field: 'statIds' | 'archetypeTags', values: readonly string[], context: z.RefinementCtx): void {
  if (new Set(values).size !== values.length) {
    context.addIssue({ code: 'custom', message: `${field} repeats a value; each may appear once` });
    return;
  }
  if (values.some((value, index) => index > 0 && compareByCodeUnit(values[index - 1] ?? '', value) > 0)) {
    context.addIssue({ code: 'custom', message: `${field} is not sorted by code unit` });
  }
}

export const RareJewelTrackedEntrySchema = z
  .strictObject({
    kind: z.literal('rare-jewel-3mod'),
    jewelType: RareJewelTypeSchema,
    split: RareJewelSplitSchema,
    statIds: z.tuple([StatIdSchema, StatIdSchema, StatIdSchema]).superRefine((statIds, context) => {
      checkSortedSet('statIds', statIds, context);
    }),
    archetypeTags: z
      .array(z.string().min(1))
      .min(1, { message: 'archetypeTags is empty; an entry names at least one archetype' })
      .superRefine((tags, context) => {
        checkSortedSet('archetypeTags', tags, context);
      }),
    status: RareJewelStatusSchema,
    prunedReason: PrunedReasonSchema.optional(),
  })
  .superRefine((entry, context) => {
    if (entry.status === 'pruned' && entry.prunedReason === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['prunedReason'],
        message: 'a pruned entry is a tombstone carrying its reason (AD-12, AD-47)',
      });
    }
    if (entry.status === 'active' && entry.prunedReason !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['prunedReason'],
        message: 'only a pruned entry carries a prune reason (AD-47)',
      });
    }
  });

export const RareJewelTrackedFileSchema = z
  .strictObject({
    schemaVersion: SchemaVersionSchema,
    archetypes: z.array(RareJewelArchetypeSchema),
    entries: z.array(RareJewelTrackedEntrySchema),
  })
  .superRefine((file, context) => {
    checkRareJewelTrackedFile(file, context);
  });

export type RareJewelType = z.infer<typeof RareJewelTypeSchema>;
export type RareJewelSplit = z.infer<typeof RareJewelSplitSchema>;
export type RareJewelStatus = z.infer<typeof RareJewelStatusSchema>;
export type RareJewelArchetype = z.infer<typeof RareJewelArchetypeSchema>;
export type RareJewelTrackedEntry = z.infer<typeof RareJewelTrackedEntrySchema>;
export type RareJewelTrackedFile = z.infer<typeof RareJewelTrackedFileSchema>;
