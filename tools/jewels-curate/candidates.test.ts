import { compareByCodeUnit } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { formCandidates, trackedEntryOf, tripleOf } from './candidates.ts';
import { EXCEPTIONS_PATH, POOLS_PATH, readData, readJewelWeights, readSeed, readSeedArchetypes, SMALL_ARCHETYPE } from './fixture.ts';
import { readPools } from './input-files.ts';

const weights = readJewelWeights();

describe('formCandidates', () => {
  it('forms the keys and tags of the seed from its pools', () => {
    const { candidates, dropped, unvalidated } = formCandidates(readSeedArchetypes(), weights);
    const seed = new Map(readSeed().map((entry) => [tripleOf(entry.className, entry.statIds).key, entry.archetypeTags]));

    expect(candidates).toHaveLength(3892);
    expect(new Map(candidates.map(({ key, archetypeTags }) => [key, archetypeTags]))).toEqual(seed);
    expect([...dropped]).toEqual([['rare-jewel-mod-group', 5]]);
    expect(unvalidated).toBe(202);
  });

  it('keeps the triples that a partial pool cannot judge', () => {
    const { candidates } = formCandidates(readSeedArchetypes(), weights);
    expect(candidates.filter(({ statIds }) => statIds.includes('explicit.stat_3102607795')).length).toBeGreaterThan(0);
  });

  it('drops a triple that tags keep apart, and a triple outside a complete pool', () => {
    const [prefix = ''] = SMALL_ARCHETYPE.prefixStatIds;
    const [suffix = ''] = SMALL_ARCHETYPE.suffixStatIds;
    const blocked = structuredClone(weights);
    const pools = blocked.bases.jewel?.Ruby;
    const tiers = [...(pools?.prefix.entries ?? []), ...(pools?.suffix.entries ?? [])];
    for (const tier of tiers) {
      const [line] = tier.lines;
      if (line?.statId === prefix) {
        Object.assign(tier, { addsTags: ['no_a'], blockedByTags: ['no_b'] });
      } else if (line?.statId === suffix) {
        Object.assign(tier, { addsTags: ['no_b'], blockedByTags: ['no_a'] });
      }
    }
    const apart = formCandidates([SMALL_ARCHETYPE], blocked);
    expect(apart.dropped.keys().toArray()).toEqual(['rare-jewel-blocked-tag']);
    expect(apart.candidates).toHaveLength(2);

    const outside = formCandidates([{ ...SMALL_ARCHETYPE, prefixStatIds: [...SMALL_ARCHETYPE.prefixStatIds, 'explicit.stat_1'] }], weights);
    expect(outside.dropped.keys().toArray()).toEqual(['rare-jewel-slot-pool']);
    expect(outside.candidates).toHaveLength(4);
  });

  it('forms both splits, and a triple of two archetypes once with both tags sorted', () => {
    const twin = { ...SMALL_ARCHETYPE, id: 'ruby-a-twin' };
    const { candidates } = formCandidates([SMALL_ARCHETYPE, twin], weights);
    expect(candidates.map(({ split }) => split).toSorted(compareByCodeUnit)).toEqual(['1P+2S', '1P+2S', '2P+1S', '2P+1S']);
    expect(candidates.map(({ archetypeTags }) => archetypeTags)).toEqual(Array.from({ length: 4 }, () => ['ruby-a-twin', 'ruby-small']));
  });

  it('forms no triple with the same stat twice from a repeated pool stat', () => {
    const [first = ''] = SMALL_ARCHETYPE.prefixStatIds;
    const repeated = { ...SMALL_ARCHETYPE, prefixStatIds: [...SMALL_ARCHETYPE.prefixStatIds, first] };
    expect(formCandidates([repeated], weights).candidates).toHaveLength(4);
  });
});

describe('trackedEntryOf', () => {
  it('gives only a pruned entry a reason', () => {
    const [candidate] = formCandidates([SMALL_ARCHETYPE], weights).candidates;
    if (candidate === undefined) {
      throw new Error('no candidate');
    }
    expect(trackedEntryOf(candidate)).toMatchObject({ status: 'active' });
    expect(trackedEntryOf(candidate)).not.toHaveProperty('prunedReason');
    expect(trackedEntryOf(candidate, 'why')).toMatchObject({ status: 'pruned', prunedReason: 'why' });
  });
});

// The start state of E02-REQ-14. The first operator edit of a file removes its test; no other test reads either file.
it('commits the pools of the seed', () => {
  expect(readPools(POOLS_PATH)).toEqual({ ok: true, value: readSeedArchetypes() });
});

it('commits an empty exceptions file', () => {
  expect(readData(EXCEPTIONS_PATH)).toEqual({ active: [], pruned: [] });
});
