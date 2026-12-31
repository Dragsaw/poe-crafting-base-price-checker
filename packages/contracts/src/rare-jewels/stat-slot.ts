import type { RareJewelArchetype } from './tracked-file.ts';

/** What the slot lookup reads of an archetype. */
export type RareJewelPools = Pick<RareJewelArchetype, 'jewelType' | 'prefixStatIds' | 'suffixStatIds'>;

export type RareJewelStatSlot = 'prefix' | 'suffix';

/** `undefined` for a stat that no pool of the jewel type holds, or that both slots hold. */
export type RareJewelStatSlots = (jewelType: RareJewelPools['jewelType'], statId: string) => RareJewelStatSlot | undefined;

/** The slot of each stat, from the archetype pools: its only source (AD-47). */
export function rareJewelStatSlots(archetypes: readonly RareJewelPools[]): RareJewelStatSlots {
  const slots = new Map<string, Map<string, RareJewelStatSlot | undefined>>();
  for (const { jewelType, prefixStatIds, suffixStatIds } of archetypes) {
    const ofType = slots.get(jewelType) ?? new Map<string, RareJewelStatSlot | undefined>();
    slots.set(jewelType, ofType);
    for (const [slot, statIds] of [['prefix', prefixStatIds], ['suffix', suffixStatIds]] as const) {
      for (const statId of statIds) {
        ofType.set(statId, ofType.has(statId) && ofType.get(statId) !== slot ? undefined : slot);
      }
    }
  }
  return (jewelType, statId) => slots.get(jewelType)?.get(statId);
}
