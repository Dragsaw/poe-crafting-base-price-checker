/** The rare-jewels descriptor of the chunk runner (AD-46). */

import {
  compareCanonicalKeys,
  parseEnvelope,
  RARE_JEWELS_TRACKED_SCHEMA_VERSION,
  rareJewelCanonicalKey,
  RareJewelTrackedFileSchema,
} from '@poe/contracts';

import { CrossFileGateError } from '../chunk/cross-file-gate.ts';
import type { SyncProfile } from '../chunk/sync-profile.ts';
import { createRareJewelPricingStep } from './pricing-step.ts';
import { SYNC_PROFILE_PATHS } from './profile-selection.ts';
import { checkRareJewels, MissingCountStatError } from './run-start.ts';
import type { RareJewelWorkItem } from './run-start.ts';

const parseTracked: SyncProfile<RareJewelWorkItem>['parseTracked'] = (data) => {
  const result = parseEnvelope(RareJewelTrackedFileSchema, data, RARE_JEWELS_TRACKED_SCHEMA_VERSION);
  if (!result.ok) {
    return result;
  }
  const { archetypes, entries } = result.value;
  return { ok: true, value: { entries: entries.map((entry) => ({ ...entry, archetypes })) } };
};

export const RARE_JEWELS_PROFILE: SyncProfile<RareJewelWorkItem> = {
  paths: SYNC_PROFILE_PATHS['rare-jewels'],
  refusals: [CrossFileGateError, MissingCountStatError],
  parseTracked,
  keyOf: rareJewelCanonicalKey,
  compareEntries: (left, right) => compareCanonicalKeys(rareJewelCanonicalKey(left), rareJewelCanonicalKey(right)),
  createStep: createRareJewelPricingStep,
  checkRunStart: checkRareJewels,
};
