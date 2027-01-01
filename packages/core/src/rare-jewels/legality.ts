import { compareByCodeUnit, rareJewelCanonicalKey, rareJewelStatSlots } from '@poe/contracts';
import type {
  CrossFileCheck,
  ModifierWeight,
  RareJewelStatSlots,
  RareJewelTrackedEntry,
  RareJewelTrackedFile,
  RareJewelType,
  WeightsClassPools,
  WeightsFile,
} from '@poe/contracts';

import { COMPLETE } from '../cross-file/complete-pool.ts';
import { isExcludedBy, isUntrackable, poolOf } from '../probability.ts';
import type { Slot } from '../probability.ts';

/** The one legality check of a jewel triple against the Weights File (AD-47). Never reads `weight`. */

export type RareJewelCheck = Extract<CrossFileCheck, `rare-jewel-${string}`>;

export interface RareJewelViolation {
  readonly check: RareJewelCheck;
  /** The entry's canonical key. */
  readonly entryKey: string;
  readonly jewelType: RareJewelType;
  readonly detail: string;
}

/** An entry that the Weights File cannot judge. Never a violation. */
export interface RareJewelUnvalidated {
  /** The entry's canonical key. */
  readonly entryKey: string;
  readonly jewelType: RareJewelType;
  readonly reason: 'weights-absent' | 'partial-pool';
}

export interface RareJewelLegality {
  readonly violations: readonly RareJewelViolation[];
  readonly unvalidated: readonly RareJewelUnvalidated[];
}

/** One modifier of a jewel: its stat and the slot it takes. */
export interface RareJewelModifier {
  readonly slot: Slot;
  readonly statId: string;
}

/** `unknown`: the Weights File does not list one of the two in its slot. */
export type RareJewelPairVerdict = 'legal' | 'unknown' | 'rare-jewel-mod-group' | 'rare-jewel-blocked-tag';

const JEWEL_CATEGORY = 'jewel';

const OTHER_SLOT: Readonly<Record<Slot, Slot>> = { prefix: 'suffix', suffix: 'prefix' };

/** The tiers that list a stat in a slot: a `not-in-game` tier lists nothing. */
function tiersOf(pools: WeightsClassPools, { slot, statId }: RareJewelModifier): readonly ModifierWeight[] {
  return pools[slot].entries.filter((tier) => !isUntrackable(tier, COMPLETE) && tier.lines.some((line) => line.statId === statId));
}

/** Whether two modifiers can be on one jewel (GM-15, GM-16); a block in one draw order only is legal (AD-17). */
export function rareJewelPairLegality(pools: WeightsClassPools, left: RareJewelModifier, right: RareJewelModifier): RareJewelPairVerdict {
  const rightTiers = tiersOf(pools, right);
  const pairs = tiersOf(pools, left).flatMap((a) => rightTiers.map((b) => [a, b] as const));
  if (pairs.length === 0) {
    return 'unknown';
  }
  if (pairs.some(([a, b]) => !isExcludedBy(b, a) || !isExcludedBy(a, b))) {
    return 'legal';
  }
  return pairs.every(([a, b]) => a.modGroup === b.modGroup) ? 'rare-jewel-mod-group' : 'rare-jewel-blocked-tag';
}

type Fault = readonly [check: RareJewelCheck, detail: string];

type SlotVerdict = 'listed' | 'unlisted' | 'wrong-slot' | 'outside-pool';

/** `unlisted` where a partial pool cannot tell; a stat listed only in the other slot is wrong at any coverage (AD-47). */
function slotVerdict(pools: WeightsClassPools, { slot, statId }: RareJewelModifier): SlotVerdict {
  if (tiersOf(pools, { slot, statId }).length > 0) {
    return 'listed';
  }
  if (tiersOf(pools, { slot: OTHER_SLOT[slot], statId }).length > 0) {
    return 'wrong-slot';
  }
  return pools[slot].poolCoverage === 'complete' ? 'outside-pool' : 'unlisted';
}

function slotFaults({ slot, statId }: RareJewelModifier, verdict: SlotVerdict): Fault[] {
  switch (verdict) {
    case 'listed':
    case 'unlisted': {
      return [];
    }
    case 'wrong-slot': {
      return [['rare-jewel-slot-pool', `${statId} is tracked as a ${slot}, and the Weights File lists it only as a ${OTHER_SLOT[slot]}`]];
    }
    case 'outside-pool': {
      return [['rare-jewel-slot-pool', `${statId} is not in the complete ${slot} pool`]];
    }
  }
}

const PAIR_DETAILS = {
  'rare-jewel-mod-group': 'share a mod group',
  'rare-jewel-blocked-tag': 'block each other by tag in both draw orders',
} as const;

/** Whether one jewel can hold both modifiers. An unlisted stat gives no proof against it. */
export function canCoexist(verdict: RareJewelPairVerdict): verdict is 'legal' | 'unknown' {
  return verdict === 'legal' || verdict === 'unknown';
}

function pairFaults(pools: WeightsClassPools, modifiers: readonly RareJewelModifier[]): Fault[] {
  const pairs = modifiers.flatMap((left, index) => modifiers.slice(index + 1).map((right) => [left, right] as const));
  return pairs.flatMap(([left, right]): Fault[] => {
    const verdict = rareJewelPairLegality(pools, left, right);
    return canCoexist(verdict) ? [] : [[verdict, `${left.statId} and ${right.statId} ${PAIR_DETAILS[verdict]}`]];
  });
}

interface EntryVerdict {
  readonly faults: readonly Fault[];
  readonly isUnlisted: boolean;
}

function checkEntry({ jewelType, statIds }: RareJewelTrackedEntry, slotOf: RareJewelStatSlots, pools: WeightsClassPools | undefined): EntryVerdict {
  const faults: Fault[] = [];
  const modifiers: RareJewelModifier[] = [];
  for (const statId of statIds) {
    const slot = slotOf(jewelType, statId);
    if (slot === undefined) {
      faults.push(['rare-jewel-slot-pool', `${statId} has no single slot in the archetype pools of ${jewelType}`]);
    } else {
      modifiers.push({ slot, statId });
    }
  }
  if (pools === undefined) {
    return { faults, isUnlisted: true };
  }
  const slotted = modifiers.map((modifier) => ({ modifier, verdict: slotVerdict(pools, modifier) }));
  faults.push(...slotted.flatMap(({ modifier, verdict }) => slotFaults(modifier, verdict)), ...pairFaults(pools, modifiers));
  return { faults, isUnlisted: slotted.some(({ verdict }) => verdict === 'unlisted') };
}

/** Every violation and every unvalidated mark of the active entries, by canonical key (AD-47, INV-19). */
export function rareJewelLegality(
  file: Pick<RareJewelTrackedFile, 'archetypes' | 'entries'>,
  weights: WeightsFile | undefined,
): RareJewelLegality {
  const slotOf = rareJewelStatSlots(file.archetypes);
  const active = new Map(file.entries.filter((entry) => entry.status === 'active').map((entry) => [rareJewelCanonicalKey(entry), entry]));
  const sorted = [...active].toSorted(([a], [b]) => compareByCodeUnit(a, b));
  if (weights === undefined) {
    return { violations: [], unvalidated: sorted.map(([entryKey, { jewelType }]) => ({ entryKey, jewelType, reason: 'weights-absent' })) };
  }

  const violations: RareJewelViolation[] = [];
  const unvalidated: RareJewelUnvalidated[] = [];
  for (const [entryKey, entry] of sorted) {
    const { jewelType } = entry;
    const lookup = poolOf(weights, JEWEL_CATEGORY, jewelType);
    const { faults, isUnlisted } = checkEntry(entry, slotOf, lookup.ok ? lookup.pools : undefined);
    const checks = [...new Set(faults.map(([check]) => check))].toSorted(compareByCodeUnit);
    for (const check of checks) {
      const details = faults.filter((fault) => fault[0] === check).map(([, detail]) => detail);
      violations.push({ check, entryKey, jewelType, detail: details.join('; ') });
    }
    if (isUnlisted && faults.length === 0) {
      unvalidated.push({ entryKey, jewelType, reason: 'partial-pool' });
    }
  }
  return { violations, unvalidated };
}
