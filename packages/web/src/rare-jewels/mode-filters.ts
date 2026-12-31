import { RareJewelTypeSchema, type RareJewelTrackedFile, type RareJewelType } from '@poe/contracts';
import type { RareJewelFilter } from '@poe/core';
import { useCallback, useState } from 'react';

import type { StatTexts } from '../list/combination-text';
import { readStoredThreshold, writeStoredThreshold, type ThresholdSlot } from '../threshold/threshold-storage';

/** This mode's own threshold (AD-51): it never shares the key or the range of Crafting Bases. */
export const RARE_JEWELS_THRESHOLD: ThresholdSlot = { key: 'poe-cbpc.rareJewels.payoutThreshold', max: 2 };

interface PickerOption {
  readonly id: string;
  readonly text: string;
  /** The words of the game and the trade site, for the search alone. */
  readonly tradeText?: string;
  /** The text is a raw id. */
  readonly isVerbatim?: boolean;
}

export interface PickerGroup {
  /** Set only where the options of several jewel types stand side by side. */
  readonly heading?: RareJewelType;
  readonly options: readonly PickerOption[];
}

type Tracked = Pick<RareJewelTrackedFile, 'archetypes' | 'entries'>;

export function archetypeGroups({ archetypes }: Tracked, jewelType: RareJewelType | undefined): readonly PickerGroup[] {
  const optionsOf = (type: RareJewelType): PickerOption[] =>
    archetypes.filter((archetype) => archetype.jewelType === type).map(({ id, name }) => ({ id, text: name }));
  return jewelType === undefined
    ? RareJewelTypeSchema.options.map((type) => ({ heading: type, options: optionsOf(type) })).filter(({ options }) => options.length > 0)
    : [{ options: optionsOf(jewelType) }];
}

/** Trade text without its leading value. Before `of` or a second value, the rest alone would say something else. */
function modifierText(tradeText: string): string {
  const text = tradeText.replace(/^#%?\s+(?!of\s|to\s+#)(?:to\s+)?/, '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The catalogue in the words of this mode (EXPERIENCE.md, *Rare Jewels mode*, *Modifier names*). */
export function modifierTexts(tradeTexts: StatTexts): StatTexts {
  return new Map([...tradeTexts].map(([statId, text]) => [statId, modifierText(text)]));
}

/** A stat with no catalogue text prints its id. */
export function statText(statId: string, stats: StatTexts): string {
  return stats.get(statId) ?? statId;
}

export function modifierGroups({ entries }: Tracked, jewelType: RareJewelType | undefined, stats: StatTexts, tradeTexts?: StatTexts): readonly PickerGroup[] {
  const statIds = new Set(
    entries.filter((entry) => entry.status === 'active' && (jewelType === undefined || entry.jewelType === jewelType)).flatMap((entry) => entry.statIds),
  );
  const options = [...statIds].map((id) => ({ id, text: statText(id, stats), tradeText: tradeTexts?.get(id), isVerbatim: !stats.has(id) }));
  return [{ options: options.toSorted((a, b) => a.text.localeCompare(b.text) || a.id.localeCompare(b.id)) }];
}

/** Keeps the options that hold each typed word, in any order. A word without a letter is a value, which no option has. */
export function searched(groups: readonly PickerGroup[], query: string): readonly PickerGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => /\p{L}/u.test(word));
  const isFound = ({ text, tradeText = '' }: PickerOption): boolean => {
    const searchable = `${text} ${tradeText}`.toLowerCase();
    return words.every((word) => searchable.includes(word));
  };
  return groups.map((group) => ({ ...group, options: group.options.filter((option) => isFound(option)) }));
}

function toggled(values: readonly string[], value: string): readonly string[] {
  return values.includes(value) ? values.filter((other) => other !== value) : [...values, value];
}

/** The choices that `groups` still offers. */
function offered(values: readonly string[], groups: readonly PickerGroup[]): readonly string[] {
  const ids = new Set(groups.flatMap(({ options }) => options.map(({ id }) => id)));
  return values.filter((value) => ids.has(value));
}

export interface ModeFilters {
  readonly filter: RareJewelFilter;
  readonly changeType: (jewelType: RareJewelType | undefined) => void;
  readonly changeThreshold: (threshold: number) => void;
  /** Without an id, clears the choice. */
  readonly pickArchetype: (id?: string) => void;
  readonly pickModifier: (id?: string) => void;
}

/** Only the threshold survives a reload (EXPERIENCE.md, *Rare Jewels mode*, *What survives a reload*). */
export function useModeFilters(tracked: Tracked, stats: StatTexts): ModeFilters {
  const [filter, setFilter] = useState<RareJewelFilter>(() => ({
    archetypeTags: [],
    statIds: [],
    threshold: readStoredThreshold(undefined, RARE_JEWELS_THRESHOLD),
  }));
  // A choice that the new type does not have can match nothing, so it goes.
  const changeType = useCallback(
    (jewelType: RareJewelType | undefined) => {
      setFilter((current) => ({
        ...current,
        jewelType,
        archetypeTags: offered(current.archetypeTags, archetypeGroups(tracked, jewelType)),
        statIds: offered(current.statIds, modifierGroups(tracked, jewelType, stats)),
      }));
    },
    [tracked, stats],
  );
  const changeThreshold = useCallback((threshold: number) => {
    setFilter((current) => ({ ...current, threshold }));
    writeStoredThreshold(threshold, undefined, RARE_JEWELS_THRESHOLD);
  }, []);
  const pickArchetype = useCallback((id?: string) => {
    setFilter((current) => ({ ...current, archetypeTags: id === undefined ? [] : toggled(current.archetypeTags, id) }));
  }, []);
  const pickModifier = useCallback((id?: string) => {
    setFilter((current) => ({ ...current, statIds: id === undefined ? [] : toggled(current.statIds, id) }));
  }, []);
  return { filter, changeType, changeThreshold, pickArchetype, pickModifier };
}
