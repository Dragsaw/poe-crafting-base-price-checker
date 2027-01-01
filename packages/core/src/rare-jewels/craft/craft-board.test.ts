import { compareByCodeUnit } from '@poe/contracts';
import type { DatasetEntry, RareJewelTrackedEntry, RareJewelType } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { observation, OLD_LEAGUE, priced } from '../../rank/test-support.ts';
import type { RareJewelFilter, RareJewelInput } from '../priced-triples.ts';
import { stashSearchTriples } from '../stash-search.ts';
import { JEWEL_TYPES, smallPool } from '../stash-search/stash-test-support.ts';
import { inputOf, keyOf, pricedInput, publishedAs, triple } from '../test-support.ts';
import { craftBoard } from './craft-board.ts';
import type { CraftBoard, CraftBoardRow } from './craft-board.ts';
import { craftChances } from './craft-chances.ts';
import type { CraftChance, CraftChances } from './craft-chances.ts';

/** An active triple of `'p0 p1 s0'`. */
const tracked = (stats: string, jewelType: RareJewelType = 'Ruby', over: Partial<RareJewelTrackedEntry> = {}): RareJewelTrackedEntry => {
  const [a = '', b = '', c = ''] = stats.split(' ', 3);
  return triple('', { statIds: [a, b, c], jewelType, ...over });
};

/** The board of a pool with four modifiers in each slot, for the types of the tracked list. */
function boardOf(input: RareJewelInput, threshold = 1): CraftBoard {
  const types = JEWEL_TYPES.filter((jewelType) => input.tracked.entries.some((entry) => entry.jewelType === jewelType));
  // The reverse of the order of the sections.
  const chances = types.toReversed().map((jewelType) => craftChances(smallPool(4, 4, { jewelType }), stashSearchTriples(input, jewelType), threshold));
  return craftBoard(input, chances);
}

const namesOf = (rows: readonly CraftBoardRow[]): string[] => rows.map(({ jewelType, statIds }) => `${jewelType} ${statIds.join(' ')}`);

const even = (share: number): CraftChance => ({ share, withoutRough: share, atMost: share });

/** Invented chances of pairs at the threshold 1. */
const chancesOf = (rows: readonly (readonly [stats: string, hit: number, jackpot: number])[]): CraftChances => ({
  jewelType: 'Ruby',
  threshold: 1,
  singles: [{ statIds: ['p0'], hit: even(0.1), jackpot: even(0) }, { statIds: ['p1'], hit: even(0.3), jackpot: even(0) }],
  pairs: rows.map(([stats, hit, jackpot]) => ({ statIds: stats.split(' '), hit: even(hit), jackpot: even(jackpot) })),
});

const sharesOf = ({ ranked }: CraftBoard): ReadonlyMap<string, CraftChance> => new Map([...ranked.singles, ...ranked.pairs].map(({ rowKey, hit }) => [rowKey, hit]));

const pricedFrom = (entries: readonly RareJewelTrackedEntry[], start: number): DatasetEntry[] => entries.slice(start).map((entry) => publishedAs(entry, priced(5)));

describe('craftBoard, the order', () => {
  const input = pricedInput([[tracked('p0 p1 s0'), 5]]);

  it('puts the higher chance of a hit first, then of a jackpot, then the key (E07-REQ-04)', () => {
    const chances = chancesOf([
      ['p3 s0', 0.5, 0.1],
      ['p2 s0', 0.5, 0.1],
      // A rounding error above the others, and no jackpot.
      ['p1 s0', 0.5 + 1e-15, 0],
      ['p0 s0', 0.5, 0.2],
      ['p0 s1', 0.6, 0],
    ]);
    expect(namesOf(craftBoard(input, [chances]).ranked.pairs)).toEqual(['Ruby p0 s1', 'Ruby p0 s0', 'Ruby p2 s0', 'Ruby p3 s0', 'Ruby p1 s0']);
    expect(namesOf(craftBoard(input, [chances]).ranked.singles)).toEqual(['Ruby p1', 'Ruby p0']);
  });

  it('leaves out a row with share 0, also with a bound above it (E07-REQ-04)', () => {
    const chances = chancesOf([['p0 s0', 0.5, 0]]);
    const open = { statIds: ['p1', 's0'], hit: { share: 0, withoutRough: 0, atMost: 0.5 }, jackpot: even(0) };
    expect(namesOf(craftBoard(input, [{ ...chances, pairs: [open, ...chances.pairs] }]).ranked.pairs)).toEqual(['Ruby p0 s0']);
  });

  it('ranks the complete types together, each row with its type and a key', () => {
    const { ranked, unfinished } = boardOf(pricedInput([[tracked('p0 p1 s0'), 5], [tracked('p0 p1 s0', 'Sapphire'), 50]]));
    expect(unfinished).toEqual([]);
    expect(namesOf(ranked.pairs).slice(0, 2)).toEqual(['Sapphire p0 s0', 'Sapphire p1 s0']);
    expect(ranked.pairs[0]?.rowKey).toBe('["Sapphire","p0","s0"]');
    expect(namesOf(ranked.singles).slice(0, 4)).toEqual(['Sapphire p0', 'Sapphire p1', 'Sapphire s0', 'Ruby p0']);
  });
});

describe('craftBoard, the filters', () => {
  const entries = [
    tracked('p0 p1 s0', 'Ruby', { archetypeTags: ['melee'] }),
    tracked('p2 s1 s2', 'Ruby', { archetypeTags: ['melee', 'totem'] }),
    tracked('p0 p1 s1', 'Ruby', { archetypeTags: ['bow'] }),
    tracked('p0 p1 s0', 'Emerald', { archetypeTags: ['bow'] }),
  ];
  const filtered = (filter: Partial<RareJewelFilter>): CraftBoard => boardOf(pricedInput(entries.map((entry) => [entry, 5] as const), filter));
  const all = filtered({});

  it('keeps a pair of no triple while no Archetype is chosen (E07-REQ-04)', () => {
    // Its hit is `p0 p1 s1`, which leaves `s2` out.
    expect(all.ranked.pairs.find(({ rowKey }) => rowKey === '["Ruby","p0","s2"]')?.completions).toEqual([]);
  });

  it('drops a pair that stands in no triple of the Archetype, and keeps its single modifiers (E07-REQ-04)', () => {
    const { ranked } = filtered({ archetypeTags: ['melee'] });
    expect(namesOf(ranked.pairs).toSorted(compareByCodeUnit)).toEqual(['Ruby p0 s0', 'Ruby p1 s0', 'Ruby p2 s1', 'Ruby p2 s2']);
    expect(namesOf(ranked.singles).toSorted(compareByCodeUnit)).toEqual(['Ruby p0', 'Ruby p1', 'Ruby p2', 'Ruby s0', 'Ruby s1', 'Ruby s2']);
    expect(namesOf(filtered({ archetypeTags: ['totem', 'bow'] }).ranked.pairs)).toContain('Emerald p0 s0');
  });

  it('keeps a magic jewel of the Archetype whose own triple has no price or a low one (E07-REQ-04)', () => {
    const own = (stats: string): RareJewelTrackedEntry => tracked(stats, 'Ruby', { archetypeTags: ['melee'] });
    const hit = tracked('p0 p1 s0', 'Ruby', { archetypeTags: ['bow'] });
    const { unfinished } = boardOf(pricedInput([[hit, 5], [own('p0 s0 s1')], [own('p1 s0 s2'), 0.1]], { archetypeTags: ['melee'] }));
    expect(namesOf(unfinished[0]?.pairs ?? []).toSorted(compareByCodeUnit)).toEqual(['Ruby p0 s0', 'Ruby p0 s1', 'Ruby p1 s0', 'Ruby p1 s2']);
  });

  it('keeps the rows with every chosen modifier, and the rows of the chosen type (E07-REQ-04)', () => {
    const { ranked } = filtered({ jewelType: 'Ruby', statIds: ['p0', 's1'] });
    expect(namesOf(ranked.pairs)).toEqual(['Ruby p0 s1']);
    expect(ranked.singles).toEqual([]);
    expect(new Set(filtered({ jewelType: 'Emerald' }).ranked.pairs.map(({ jewelType }) => jewelType))).toEqual(new Set(['Emerald']));
  });

  it('changes no chance (E07-REQ-04)', () => {
    const before = sharesOf(all);
    for (const filter of [{ archetypeTags: ['melee'] }, { statIds: ['p0'] }, { jewelType: 'Ruby' as const }]) {
      const after = sharesOf(filtered(filter));
      expect(after.size).toBeGreaterThan(0);
      expect([...after].filter(([rowKey, hit]) => before.get(rowKey)?.share !== hit.share)).toEqual([]);
    }
  });

  it('says whether a magic jewel can hold the chosen modifiers, also without a hit', () => {
    const canHold = (filter: Partial<RareJewelFilter>): boolean => filtered(filter).holdsChosen;
    expect(all.holdsChosen).toBe(true);
    expect(namesOf(filtered({ jewelType: 'Emerald', statIds: ['p3', 's3'] }).ranked.pairs)).toEqual([]);
    expect(canHold({ jewelType: 'Emerald', statIds: ['p3', 's3'] })).toBe(true);
    expect(canHold({ statIds: ['p0', 'p1'] })).toBe(false);
    expect(canHold({ statIds: ['p0', 'x9'] })).toBe(false);
  });
});

describe('craftBoard, the best third modifiers', () => {
  const prices = [['p0 p1 s0', 3], ['p0 p2 s0', 9], ['p0 p3 s0', 1], ['p0 s0 s1', 7], ['p0 s0 s2', 7], ['p0 s0 s3', 0.5]] as const;
  const items = prices.map(([stats, price]) => [tracked(stats), price] as const);

  it('are the three dearest hits, each with its trust (E07-REQ-04)', () => {
    const thin = publishedAs(tracked('p0 p2 s0'), { state: 'priced', observation: { ...observation(9), sampleSize: 1 } });
    const input = pricedInput(items);
    const dataset = input.dataset.map((entry) => (entry.entryKey === thin.entryKey ? thin : entry));
    const row = boardOf({ ...input, dataset }).ranked.pairs.find(({ statIds }) => statIds.join(' ') === 'p0 s0');
    const current = { verdict: 'current', reasons: [] };
    expect(row?.completions).toEqual([
      { statIds: ['p2'], entryKey: thin.entryKey, priceDivine: 9, trust: { verdict: 'rough', reasons: [{ kind: 'thin', listings: 1 }] } },
      { statIds: ['s1'], entryKey: keyOf(tracked('p0 s0 s1')), priceDivine: 7, trust: current },
      { statIds: ['s2'], entryKey: keyOf(tracked('p0 s0 s2')), priceDivine: 7, trust: current },
    ]);
  });

  it('put the lower key first at equal prices, whatever the order of the list (E07-REQ-04)', () => {
    const row = boardOf(pricedInput(items.toReversed())).ranked.pairs.find(({ statIds }) => statIds.join(' ') === 'p0 s0');
    expect(row?.completions.map(({ statIds }) => statIds)).toEqual([['p2'], ['s1'], ['s2']]);
  });

  it('name the two others of each hit for a single modifier', () => {
    const row = boardOf(pricedInput(items)).ranked.singles.find(({ statIds }) => statIds[0] === 'p1');
    expect(row?.completions.map(({ statIds }) => statIds)).toEqual([['p0', 's0']]);
  });

  it('count a triple that costs exactly the limit (E07-REQ-04)', () => {
    const row = boardOf(pricedInput([[tracked('p0 p1 s0'), 1]])).ranked.pairs.find(({ statIds }) => statIds.join(' ') === 'p0 s0');
    expect(row).toMatchObject({ completions: [{ statIds: ['p1'], priceDivine: 1 }], openCompletions: 0 });
  });

  it('stay empty, with the count of the triples that can still be one (INV-8)', () => {
    // The hit leaves `s0` out.
    const waiting = [[tracked('p0 p1 s1'), 5], [tracked('p0 s0 s2')], [tracked('p0 p2 s0')], [tracked('p2 p3 s0')]] as const;
    const row = boardOf(pricedInput(waiting)).unfinished[0]?.pairs.find(({ statIds }) => statIds.join(' ') === 'p0 s0');
    expect(row).toMatchObject({ completions: [], openCompletions: 2 });
  });

  it('count a triple whose search found no listing as one that can still be one (INV-8)', () => {
    const [hit, unlisted] = [tracked('p0 p1 s1'), tracked('p0 s0 s2')];
    const { ranked } = boardOf(inputOf([hit, unlisted], [publishedAs(hit, priced(5)), publishedAs(unlisted, { state: 'no-listings' })]));
    expect(ranked.pairs.find(({ statIds }) => statIds.join(' ') === 'p0 s0')).toMatchObject({ completions: [], openCompletions: 1 });
  });

  it('come from every build, also while an Archetype is chosen (E07-REQ-04)', () => {
    const melee = tracked('p0 p1 s0', 'Ruby', { archetypeTags: ['melee'] });
    const bow = tracked('p0 p2 s0', 'Ruby', { archetypeTags: ['bow'] });
    const { ranked } = boardOf(pricedInput([[melee, 2], [bow, 9]], { archetypeTags: ['melee'] }));
    expect(ranked.pairs.find(({ statIds }) => statIds.join(' ') === 'p0 s0')?.completions.map(({ priceDivine }) => priceDivine)).toEqual([9, 2]);
  });

  it('follow the limit of the chances and not the newer one of the filter (AD-54)', () => {
    const row = boardOf(pricedInput(items, { threshold: 1 }), 8).ranked.pairs.find(({ statIds }) => statIds.join(' ') === 'p0 s0');
    expect(row?.completions.map(({ priceDivine }) => priceDivine)).toEqual([9]);
  });
});

describe('craftBoard, a type that is still being priced', () => {
  const STATS = ['p0', 'p1', 'p2', 'p3', 's0', 's1', 's2', 's3'];
  const twenty = (jewelType: RareJewelType): RareJewelTrackedEntry[] =>
    STATS.flatMap((a, at) => STATS.slice(at + 1).flatMap((b, step) => STATS.slice(at + step + 2).map((c) => tracked(`${a} ${b} ${c}`, jewelType)))).slice(0, 20);

  it('stands apart above 1 in 20 triples not yet searched, and not at it (PA-15)', () => {
    const [ruby, emerald] = [twenty('Ruby'), twenty('Emerald')];
    const { ranked, unfinished } = boardOf(inputOf([...ruby, ...emerald], [...pricedFrom(ruby, 1), ...pricedFrom(emerald, 2)]));
    expect(new Set(ranked.pairs.map(({ jewelType }) => jewelType))).toEqual(new Set(['Ruby']));
    expect(unfinished).toMatchObject([{ jewelType: 'Emerald', active: 20, priced: 18 }]);
    expect(unfinished[0]?.pairs.length).toBeGreaterThan(0);
  });

  it('keeps its place and its counts under a modifier filter (PA-15)', () => {
    const emerald = twenty('Emerald');
    // The two triples without a search are `p0 p1 p2` and `p0 p1 p3`.
    const { ranked, unfinished } = boardOf(inputOf(emerald, pricedFrom(emerald, 2), { statIds: ['s3'] }));
    expect(ranked.singles).toEqual([]);
    expect(unfinished).toMatchObject([{ jewelType: 'Emerald', active: 20, priced: 18 }]);
  });

  it('has its own order (E07-REQ-04)', () => {
    const [hit, waiting] = [tracked('p2 p3 s3'), tracked('p0 p1 s0')];
    const { unfinished } = boardOf(inputOf([hit, waiting], [publishedAs(hit, priced(5))]));
    expect(namesOf(unfinished[0]?.pairs ?? []).slice(0, 2)).toEqual(['Ruby p2 s3', 'Ruby p3 s3']);
    expect(namesOf(unfinished[0]?.singles ?? []).slice(0, 3)).toEqual(['Ruby p2', 'Ruby p3', 'Ruby s3']);
  });

  it('counts an answered search without a listing as searched', () => {
    const ruby = twenty('Ruby');
    const empty = ruby.slice(0, 10).map((entry) => publishedAs(entry, { state: 'no-listings' }));
    expect(boardOf(inputOf(ruby, [...empty, ...pricedFrom(ruby, 10)])).unfinished).toEqual([]);
  });

  it('stands apart when each triple is searched and none has a price (E07-REQ-04)', () => {
    const entry = tracked('p0 p1 s0');
    expect(boardOf(inputOf([entry], [publishedAs(entry, { state: 'no-listings' })]))).toEqual({
      ranked: { singles: [], pairs: [], canHaveChoice: false },
      unfinished: [{ jewelType: 'Ruby', active: 1, priced: 0, singles: [], pairs: [], canHaveRow: true }],
      holdsChosen: true,
    });
  });

  it('reads a price of the old league as no price (INV-12)', () => {
    const entry = tracked('p0 p1 s0');
    const old = publishedAs(entry, priced(5, OLD_LEAGUE), { lastSearchLeague: OLD_LEAGUE });
    expect(boardOf(inputOf([entry], [old])).unfinished).toMatchObject([{ active: 1, priced: 0, pairs: [] }]);
  });

  it('keeps the order of the types, and follows the Jewel Type filter only', () => {
    const entries = [tracked('p0 p1 s0', 'Sapphire'), tracked('p0 p1 s0', 'Ruby'), tracked('p0 p1 s0', 'Emerald')];
    const sectionsOf = (filter: Partial<RareJewelFilter>): string[] => boardOf(inputOf(entries, [], filter)).unfinished.map(({ jewelType }) => jewelType);
    expect(sectionsOf({})).toEqual(['Ruby', 'Emerald', 'Sapphire']);
    expect(sectionsOf({ jewelType: 'Emerald' })).toEqual(['Emerald']);
    expect(sectionsOf({ archetypeTags: ['bow'], statIds: ['p0'] })).toEqual(['Ruby', 'Emerald', 'Sapphire']);
  });

  it('can have a row exactly when a missing price can still bring a magic jewel of the choice over the limit', () => {
    const entries = [['p0 p1 s0', 'melee'], ['p2 p3 s1', 'bow'], ['p2 p3 s2', 'melee']].map(([stats = '', tag = '']) => tracked(stats, 'Ruby', { archetypeTags: [tag] }));
    const partOf = (filter: Partial<RareJewelFilter>, priceDivine?: number) => boardOf(pricedInput(entries.map((entry) => [entry, entry === entries[0] ? priceDivine : undefined]), filter)).unfinished[0];
    const canHave = (filter: Partial<RareJewelFilter>, priceDivine?: number): boolean | undefined => partOf(filter, priceDivine)?.canHaveRow;
    // Two modifiers: together in a triple, or each in another one. The craft can add the two that are missing.
    expect([canHave({ statIds: ['p2', 's1'] }), canHave({ statIds: ['p0', 's1'] })]).toEqual([true, true]);
    // A build with a modifier needs one triple with both: it says which jewels the player uses.
    expect([canHave({ archetypeTags: ['bow'], statIds: ['s1'] }), canHave({ archetypeTags: ['bow'], statIds: ['s2'] })]).toEqual([true, false]);
    expect(canHave({ archetypeTags: ['totem'] })).toBe(false);
    // `s3` stands in no triple, but a jewel with it can still become the hit.
    expect(canHave({ statIds: ['s3'] })).toBe(true);
    expect([canHave({ statIds: ['s3'] }, 5), partOf({ statIds: ['s3'] }, 5)?.pairs.length]).toEqual([true, 2]);
  });

  it('cannot have a row for a choice that only priced triples below the limit can complete', () => {
    const entries = [[tracked('p0 p1 s0', 'Ruby', { archetypeTags: ['bow'] }), 0.1], [tracked('p2 p3 s1')], [tracked('p2 p3 s2')]] as const;
    const canHave = (filter: Partial<RareJewelFilter>): boolean | undefined => boardOf(pricedInput(entries, filter)).unfinished[0]?.canHaveRow;
    expect([canHave({ archetypeTags: ['bow'], statIds: ['p0', 's0'] }), canHave({ statIds: ['p2', 's0'] })]).toEqual([false, true]);
  });

  it('says if a complete type has a magic jewel of the choice, also without a chance', () => {
    const entries = [[tracked('p0 p1 s0'), 0.1], [tracked('p0 p1 s0', 'Emerald')]] as const;
    expect(boardOf(pricedInput(entries, { statIds: ['p0'] })).ranked).toEqual({ singles: [], pairs: [], canHaveChoice: true });
    // `p3` stands in no triple, but a magic jewel can hold it. None can hold two prefixes.
    const canHave = (...statIds: string[]): boolean => boardOf(pricedInput(entries, { statIds })).ranked.canHaveChoice;
    expect([canHave('p3'), canHave('p0', 'p3')]).toEqual([true, false]);
  });

  it('shows nothing of a type without an active triple, and no pruned triple (INV-19)', () => {
    const input = pricedInput([[tracked('p0 p1 s0', 'Ruby', { status: 'pruned', prunedReason: 'no market' }), 5]]);
    expect(boardOf(input)).toMatchObject({ ranked: { singles: [], pairs: [] }, unfinished: [] });
  });
});
