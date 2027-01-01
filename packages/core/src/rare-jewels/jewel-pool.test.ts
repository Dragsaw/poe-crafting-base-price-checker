import type { ModifierWeight } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { line, pools, tier, weightsOf } from '../cross-file/test-support.ts';
import { jewelPool } from './jewel-pool.ts';
import type { JewelPoolSources } from './jewel-pool.ts';
import { catalogueOf } from './stash-search/stash-test-support.ts';

const TEXTS = { a: '#% increased Fire Damage', b: '#% increased Cold Damage', c: '#% increased Speed', x: 'Add #% of Shield' };
const affixNames = new Map([['a', 'Flaming'], ['b', 'Chilling'], ['c', 'of Speed'], ['x', 'of Barriers']]);
const archetypes = [{ jewelType: 'Sapphire' as const, prefixStatIds: ['a'], suffixStatIds: ['c', 'x'] }];

function sourcesOf(prefixes: readonly ModifierWeight[], over: Partial<JewelPoolSources> = {}): JewelPoolSources {
  const classPools = pools(prefixes, [tier([line('c', [1, 2])], { modGroup: 'speed' })], { suffix: 'partial' });
  return { weights: weightsOf({ jewel: { Sapphire: classPools } }), archetypes, stats: catalogueOf(TEXTS), affixNames, ...over };
}

const PREFIXES = [tier([line('a', [8, 12])], { modGroup: 'damage' }), tier([line('b', [8, 12])], { modGroup: 'damage' })];

describe('jewelPool (E06-REQ-05)', () => {
  it('gives each modifier its slot, name and wordings, and the stat that only the archetypes hold (GM-70)', () => {
    expect(jewelPool('Sapphire', sourcesOf(PREFIXES)).modifiers).toEqual([
      { slot: 'prefix', statId: 'a', affixName: 'Flaming', wordings: ['8(8-12)% increased Fire Damage'] },
      { slot: 'prefix', statId: 'b', affixName: 'Chilling', wordings: ['8(8-12)% increased Cold Damage'] },
      { slot: 'suffix', statId: 'c', affixName: 'of Speed', wordings: ['1(1-2)% increased Speed'] },
      { slot: 'suffix', statId: 'x', affixName: 'of Barriers', wordings: ['Add 1% of Shield', 'Add -1% of Shield'] },
    ]);
  });

  it('names each pair that GM-15 forbids, and no pair of an unlisted stat', () => {
    expect(jewelPool('Sapphire', sourcesOf(PREFIXES)).excludedPairs).toEqual([['a', 'b']]);
  });

  it('does not depend on the order of the tiers', () => {
    expect(jewelPool('Sapphire', sourcesOf(PREFIXES.toReversed()))).toEqual(jewelPool('Sapphire', sourcesOf(PREFIXES)));
  });

  it('leaves out a tier that is not in the game', () => {
    const [first, second] = PREFIXES;
    const gone: ModifierWeight[] = first && second ? [first, { ...second, weight: 0, weightSource: 'not-in-game' }] : [];
    expect(jewelPool('Sapphire', sourcesOf(gone)).modifiers.map(({ statId }) => statId)).toEqual(['a', 'c', 'x']);
    const tracked = [{ jewelType: 'Sapphire' as const, prefixStatIds: ['a', 'b'], suffixStatIds: ['c', 'x'] }];
    expect(jewelPool('Sapphire', sourcesOf(gone, { archetypes: tracked })).modifiers.map(({ statId }) => statId)).toEqual(['a', 'c', 'x']);
  });

  it('keeps each catalogue text of a stat as a possible wording', () => {
    const { result } = catalogueOf({ a: '#% more Fire Damage' });
    const stats = { result: [...catalogueOf(TEXTS).result, ...result] };
    expect(jewelPool('Sapphire', sourcesOf(PREFIXES, { stats })).modifiers[0]?.wordings).toEqual([
      '8(8-12)% increased Fire Damage',
      '8(8-12)% more Fire Damage',
    ]);
  });

  it('throws and names the stat without an affix name or a text', () => {
    expect(() => jewelPool('Sapphire', sourcesOf(PREFIXES, { affixNames: new Map([...affixNames].slice(1)) }))).toThrow(/a has no affix name/);
    expect(() => jewelPool('Sapphire', sourcesOf(PREFIXES, { stats: catalogueOf({ ...TEXTS, x: '' }) }))).toThrow(/x has no catalogue text/);
    expect(() => jewelPool('Sapphire', sourcesOf(PREFIXES, { stats: catalogueOf({ a: '#% A', b: '#% B', c: '#% C' }) }))).toThrow(
      /x has no catalogue text/,
    );
  });

  it('throws on a type without a pool, a modifier with two lines and a stat in both slots', () => {
    expect(() => jewelPool('Ruby', sourcesOf(PREFIXES))).toThrow(/does not list Ruby/);
    expect(() => jewelPool('Sapphire', sourcesOf([tier([line('a', [1, 2]), line('b', [1, 2])])]))).toThrow(/exactly one line/);
    const both = [{ jewelType: 'Sapphire' as const, prefixStatIds: ['x'], suffixStatIds: ['x'] }];
    expect(() => jewelPool('Sapphire', sourcesOf(PREFIXES, { archetypes: both }))).toThrow(/x has no single slot/);
    expect(() => jewelPool('Sapphire', sourcesOf([...PREFIXES, tier([line('c', [1, 2])])]))).toThrow(/lists c in both slots/);
  });
});
