import type { RareJewelType } from '@poe/contracts';
import { stashSearches, type JewelPool, type StashSearches, type StashSearchTriple } from '@poe/core';

/** What the worker builds from: one jewel type at one Payout Threshold, in Divine. */
export interface StashSearchRequest {
  readonly jewelType: RareJewelType;
  readonly triples: readonly StashSearchTriple[];
  readonly threshold: number;
}

/** The shape of `jewel-pools.json`, which `pnpm jewels:pools` writes. */
export type JewelPools = Readonly<Record<RareJewelType, JewelPool>>;

export function buildRequest(pools: JewelPools, { jewelType, triples, threshold }: StashSearchRequest): StashSearches {
  return stashSearches(pools[jewelType], triples, threshold);
}
