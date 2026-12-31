import { compareByCodeUnit, rareJewelCanonicalKey } from '@poe/contracts';
import type { RareJewelArchetype, RareJewelSplit, RareJewelTrackedEntry, RareJewelType, WeightsFile } from '@poe/contracts';
import { type RareJewelCheck, rareJewelLegality, type RareJewelViolation } from '@poe/core';

/** The triples that the archetype pools form (AD-52, *Candidates* and *Tags*). */

export interface Triple {
  /** The canonical key (AD-47). */
  readonly key: string;
  readonly jewelType: RareJewelType;
  readonly statIds: RareJewelTrackedEntry['statIds'];
}

export interface Candidate extends Triple {
  readonly split: RareJewelSplit;
  readonly archetypeTags: readonly string[];
}

export interface CandidateSet {
  /** By canonical key. */
  readonly candidates: readonly Candidate[];
  /** How many triples each legality check dropped. A triple that fails two checks counts in both. */
  readonly dropped: ReadonlyMap<RareJewelCheck, number>;
  /** Each pool stat that its slot does not have, with its archetypes. An operator mistake, not a normal drop. */
  readonly misplaced: readonly string[];
  /** How many candidates the Weights File cannot judge. */
  readonly unvalidated: number;
}

/** Each unordered pair of distinct values. */
export function pairsOf(values: readonly string[]): (readonly [string, string])[] {
  const distinct = [...new Set(values)];
  return distinct.flatMap((left, index) => distinct.slice(index + 1).map((right) => [left, right] as const));
}

export function tripleOf(jewelType: RareJewelType, stats: readonly [string, string, string]): Triple {
  const statIds: [string, string, string] = [...stats];
  // Sorted in place: `toSorted` loses the tuple type.
  statIds.sort(compareByCodeUnit);
  return { key: rareJewelCanonicalKey({ jewelType, statIds }), jewelType, statIds };
}

type Formed = Triple & { readonly split: RareJewelSplit };

function triplesOf({ jewelType, prefixStatIds, suffixStatIds }: RareJewelArchetype): Formed[] {
  const formed = (split: RareJewelSplit, pairs: readonly (readonly [string, string])[], singles: readonly string[]): Formed[] =>
    pairs.flatMap(([a, b]) => singles.map((single) => ({ ...tripleOf(jewelType, [a, b, single]), split })));
  return [...formed('2P+1S', pairsOf(prefixStatIds), suffixStatIds), ...formed('1P+2S', pairsOf(suffixStatIds), prefixStatIds)];
}

/** One slot per stat holds in a parsed pools file, so an archetype holds a triple exactly when it forms it. */
function formAll(archetypes: readonly RareJewelArchetype[]): Candidate[] {
  const byKey = new Map<string, { readonly formed: Formed; readonly tags: Set<string> }>();
  for (const archetype of archetypes) {
    for (const formed of triplesOf(archetype)) {
      const known = byKey.get(formed.key) ?? { formed, tags: new Set<string>() };
      known.tags.add(archetype.id);
      byKey.set(formed.key, known);
    }
  }
  return byKey
    .values()
    .map(({ formed, tags }) => ({ ...formed, archetypeTags: [...tags].toSorted(compareByCodeUnit) }))
    .toArray()
    .toSorted((a, b) => compareByCodeUnit(a.key, b.key));
}

/** The one shape of a list entry, also what the legality check reads. */
export function trackedEntryOf(candidate: Candidate, prunedReason?: string): RareJewelTrackedEntry {
  const { jewelType, split, statIds, archetypeTags } = candidate;
  return {
    kind: 'rare-jewel-3mod',
    jewelType,
    split,
    statIds,
    archetypeTags: [...archetypeTags],
    ...(prunedReason === undefined ? { status: 'active' } : { status: 'pruned', prunedReason }),
  };
}

function misplacedStats(archetypes: readonly RareJewelArchetype[], violations: readonly RareJewelViolation[]): string[] {
  const inSlotPool = violations.filter(({ check }) => check === 'rare-jewel-slot-pool');
  const lines = inSlotPool.flatMap(({ jewelType, detail }) =>
    // One violation joins the faults of its stats, and each fault starts with its stat id.
    detail.split('; ').flatMap((fault) => {
      const hasFaulty = (statIds: readonly string[]): boolean => statIds.some((statId) => fault.startsWith(`${statId} `));
      return archetypes
        .filter((archetype) => archetype.jewelType === jewelType && (hasFaulty(archetype.prefixStatIds) || hasFaulty(archetype.suffixStatIds)))
        .map(({ id }) => `archetype ${id}: ${fault}`);
    }),
  );
  return [...new Set(lines)];
}

/** Every legal triple once over all archetypes. An unvalidated triple stays: only a violation drops one (AD-47). */
export function formCandidates(archetypes: readonly RareJewelArchetype[], weights: WeightsFile): CandidateSet {
  const formed = formAll(archetypes);
  const entries = formed.map((candidate) => trackedEntryOf(candidate));
  const { violations, unvalidated } = rareJewelLegality({ archetypes: [...archetypes], entries }, weights);
  const illegal = new Set(violations.map(({ entryKey }) => entryKey));
  const dropped = new Map<RareJewelCheck, number>();
  for (const { check } of violations) {
    dropped.set(check, (dropped.get(check) ?? 0) + 1);
  }
  return { candidates: formed.filter(({ key }) => !illegal.has(key)), dropped, misplaced: misplacedStats(archetypes, violations), unvalidated: unvalidated.length };
}
