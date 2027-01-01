import { compareByCodeUnit, flattenStatCatalogue, rareJewelStatSlots } from '@poe/contracts';
import type { RareJewelPools, RareJewelType, StatCatalogue, WeightsClassPools, WeightsFile } from '@poe/contracts';

import { COMPLETE } from '../cross-file/complete-pool.ts';
import { isUntrackable, poolOf } from '../probability.ts';
import type { Slot } from '../probability.ts';
import { JEWEL_AFFIX_NAMES } from './jewel-affix-names.ts';
import { statLineWordings } from './jewel-text.ts';
import type { ValueRange } from './jewel-text.ts';
import { rareJewelPairLegality } from './legality.ts';
import type { RareJewelModifier } from './legality.ts';

/** The jewel pool of one type (AD-53): plain data, so that it can also travel as a file. */

export interface JewelPoolModifier extends RareJewelModifier {
  readonly affixName: string;
  /** Each wording that the game can print for the stat line. */
  readonly wordings: readonly string[];
}

export interface JewelPool {
  readonly jewelType: RareJewelType;
  /** Prefixes first, then by stat id. */
  readonly modifiers: readonly JewelPoolModifier[];
  /** The pairs that GM-15 or GM-16 forbid, in the order of `modifiers`. */
  readonly excludedPairs: readonly (readonly [statId: string, statId: string])[];
}

export interface JewelPoolSources {
  readonly weights: WeightsFile;
  readonly archetypes: readonly RareJewelPools[];
  readonly stats: StatCatalogue;
  /** The committed table, unless a caller has its own. */
  readonly affixNames?: ReadonlyMap<string, string>;
}

const SLOTS: readonly Slot[] = ['prefix', 'suffix'];

/** One item for each tier of a stat; `ranges` is absent when the Weights File does not list the stat. */
interface StatTier extends RareJewelModifier {
  readonly ranges?: readonly ValueRange[];
}

function listedTiers(pools: WeightsClassPools): StatTier[] {
  return SLOTS.flatMap((slot) =>
    pools[slot].entries
      .filter((tier) => !isUntrackable(tier, COMPLETE))
      .map((tier): StatTier => {
        const [line, ...others] = tier.lines;
        // GM-66: a jewel modifier has one stat line. A pool with another shape needs another rebuilt text.
        if (line === undefined || line.statId === null || others.length > 0) {
          throw new Error(`jewel pool: ${tier.sourceModifierId} does not hold exactly one line with a stat id`);
        }
        return { slot, statId: line.statId, ranges: line.ranges };
      }),
  );
}

/** The stats of the archetype pools that the Weights File names in neither slot (A-4, GM-70). A `not-in-game` stat is named, so it stays out. */
function unlistedTiers(jewelType: RareJewelType, archetypes: JewelPoolSources['archetypes'], pools: WeightsClassPools): StatTier[] {
  const known = new Set(SLOTS.flatMap((slot) => pools[slot].entries.flatMap((tier) => tier.lines.map(({ statId }) => statId))));
  const slotOf = rareJewelStatSlots(archetypes);
  const tracked = archetypes
    .filter((archetype) => archetype.jewelType === jewelType)
    .flatMap(({ prefixStatIds, suffixStatIds }) => [...prefixStatIds, ...suffixStatIds]);
  return [...new Set(tracked)]
    .filter((statId) => !known.has(statId))
    .map((statId) => {
      const slot = slotOf(jewelType, statId);
      if (slot === undefined) {
        throw new Error(`jewel pool: ${statId} has no single slot in the archetype pools of ${jewelType}`);
      }
      return { slot, statId };
    });
}

/** One stat id can have more than one catalogue text, and the game can print each of them. */
function textsByStat(stats: StatCatalogue): ReadonlyMap<string, readonly string[]> {
  const texts = new Map<string, string[]>();
  const entries = flattenStatCatalogue(stats).filter(({ text }) => text !== '');
  for (const { id, text } of entries) {
    texts.set(id, [...(texts.get(id) ?? []), text]);
  }
  return texts;
}

function excludedPairsOf(pools: WeightsClassPools, modifiers: readonly RareJewelModifier[]): JewelPool['excludedPairs'] {
  return modifiers.flatMap((left, index) =>
    modifiers
      .slice(index + 1)
      .filter((right) => !['legal', 'unknown'].includes(rareJewelPairLegality(pools, left, right)))
      .map((right) => [left.statId, right.statId] as const),
  );
}

/** One modifier for each stat, with the wordings of all its tiers. */
function modifiersOf(tiers: readonly StatTier[], texts: ReadonlyMap<string, readonly string[]>, affixNames: ReadonlyMap<string, string>): readonly JewelPoolModifier[] {
  const byStat = new Map<string, JewelPoolModifier>();
  for (const { slot, statId, ranges } of tiers) {
    const affixName = affixNames.get(statId);
    const ofStat = texts.get(statId) ?? [];
    if (affixName === undefined || ofStat.length === 0) {
      throw new Error(`jewel pool: ${statId} has no ${affixName === undefined ? 'affix name' : 'catalogue text'}`);
    }
    const earlier = byStat.get(statId);
    if (earlier !== undefined && earlier.slot !== slot) {
      throw new Error(`jewel pool: the Weights File lists ${statId} in both slots`);
    }
    const wordings = [...(earlier?.wordings ?? []), ...ofStat.flatMap((text) => statLineWordings(text, ranges))];
    byStat.set(statId, { slot, statId, affixName, wordings: [...new Set(wordings)] });
  }
  return byStat.values().toArray().toSorted((a, b) => compareByCodeUnit(a.slot, b.slot) || compareByCodeUnit(a.statId, b.statId));
}

/** The modifiers that a jewel of the type can hold. Throws on a modifier without a name or a text. */
export function jewelPool(jewelType: RareJewelType, { weights, archetypes, stats, affixNames = JEWEL_AFFIX_NAMES }: JewelPoolSources): JewelPool {
  const lookup = poolOf(weights, 'jewel', jewelType);
  if (!lookup.ok) {
    throw new Error(`jewel pool: the Weights File does not list ${jewelType}`);
  }
  const tiers = [...listedTiers(lookup.pools), ...unlistedTiers(jewelType, archetypes, lookup.pools)];
  const modifiers = modifiersOf(tiers, textsByStat(stats), affixNames);
  return { jewelType, modifiers, excludedPairs: excludedPairsOf(lookup.pools, modifiers) };
}
