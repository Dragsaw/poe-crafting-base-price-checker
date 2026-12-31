// Load-time half of the `pinned` cap (AD-7), the only reader outside
// `chunk/` of `minChunkSearches`: the runner never reads it, so it can never become a chunk bound.

import type { ConfigFile, PinnedStarvationRecord } from '@poe/contracts';

import type { ChunkStarvation } from './chunk/run-chunk.ts';
import { CRAFTING_BASES_PROFILE } from './chunk/sync-profile.ts';
import type { CuratedEntry, ProfileFiles } from './chunk/sync-profile.ts';

/** The share of a minimum chunk the pinned set may take. */
const PINNED_SHARE = 0.5;

/** `count(pinned) > 0.5 × minChunkSearches`: a validation error of the tracked file. */
export interface PinnedCapExceeded {
  readonly kind: 'pinned-cap-exceeded';
  readonly pinnedCount: number;
  /** `0.5 × minChunkSearches`, the most pinned entries the declaration allows. */
  readonly pinnedLimit: number;
  readonly minChunkSearches: number;
  readonly message: string;
}

export type PinnedCapResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: PinnedCapExceeded };

export function checkPinnedCap(
  entries: readonly CuratedEntry[],
  config: Pick<ConfigFile, 'minChunkSearches'>,
  profile: ProfileFiles = CRAFTING_BASES_PROFILE,
): PinnedCapResult {
  const pinnedCount = entries.filter((entry) => entry.status === 'pinned').length;
  const pinnedLimit = PINNED_SHARE * config.minChunkSearches;
  if (pinnedCount <= pinnedLimit) {
    return { ok: true };
  }
  return {
    ok: false,
    error: {
      kind: 'pinned-cap-exceeded',
      pinnedCount,
      pinnedLimit,
      minChunkSearches: config.minChunkSearches,
      message:
        `${profile.paths.tracked}: ${String(pinnedCount)} pinned entries exceed the cap of ${String(pinnedLimit)} ` +
        `(0.5 × minChunkSearches ${String(config.minChunkSearches)})`,
    },
  };
}

/** A pinned-cap excess as a load refusal, a `run-failure`. */
export class PinnedCapExceededError extends Error {
  readonly exceeded: PinnedCapExceeded;

  constructor(exceeded: PinnedCapExceeded) {
    super(exceeded.message);
    this.name = 'PinnedCapExceededError';
    this.exceeded = exceeded;
  }
}

export function pinnedStarvationRecord(
  starvation: ChunkStarvation,
  config: Pick<ConfigFile, 'minChunkSearches'>,
): PinnedStarvationRecord {
  return {
    kind: 'pinned-starvation',
    discoveredAllowance: starvation.discoveredAllowance,
    declaredMinChunkSearches: config.minChunkSearches,
    pinnedCount: starvation.pinnedCount,
    pinnedRefreshed: starvation.pinnedRefreshed,
    activeRefreshed: starvation.activeRefreshed,
  };
}
