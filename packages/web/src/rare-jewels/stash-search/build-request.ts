import type { RareJewelType } from '@poe/contracts';
import { craftChances, stashSearches, type CraftChances, type JewelPool, type StashSearches, type StashSearchTriple } from '@poe/core';

/** What the worker answers to each kind of request. */
export interface ResultByKind {
  readonly searches: StashSearches;
  readonly chances: CraftChances;
}

export type BuildKind = keyof ResultByKind;

/** What the worker builds from: one jewel type at one Payout Threshold, in Divine. */
export interface BuildRequest<Kind extends BuildKind = BuildKind> {
  readonly kind: Kind;
  readonly jewelType: RareJewelType;
  readonly triples: readonly StashSearchTriple[];
  readonly threshold: number;
}

/** The shape of `jewel-pools.json`, which `pnpm jewels:pools` writes. */
export type JewelPools = Readonly<Record<RareJewelType, JewelPool>>;

type Builders = { readonly [Kind in BuildKind]: (pool: JewelPool, triples: readonly StashSearchTriple[], threshold: number) => ResultByKind[Kind] };

const BUILDERS: Builders = { searches: stashSearches, chances: craftChances };

export function buildRequest<Kind extends BuildKind>(pools: JewelPools, { kind, jewelType, triples, threshold }: BuildRequest<Kind>): ResultByKind[Kind] {
  return BUILDERS[kind](pools[jewelType], triples, threshold);
}
