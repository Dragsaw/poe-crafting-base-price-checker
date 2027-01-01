import type { RareJewelTrackedEntry } from '@poe/contracts';
import type { CraftChance } from '@poe/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closePage, find } from '../../mode/test-support';
import { TEST_LEAGUE } from '../../test-support/artifact-server';
import { SEARCHES_UNAVAILABLE } from '../stash-search/stash-search-copy';
import { stubWorker, worker } from '../stash-search/stash-test-support';
import { all, cellOf, choose, OLD_LEAGUE, openMode, pick, pricedAt, published, statId, texts, triple, type Triple } from '../test-support';
import { buyOf, chancesWithout, craftText, hitsOf, invented, openCraft, refuseWorker, rowsOf, setThreshold, statementKinds, sure } from './craft-test-support';

beforeEach(stubWorker);
afterEach(() => {
  closePage();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const RUBY = published(triple(['p1', 'p2', 's1']), pricedAt(3));
const OTHER_RUBY = published(triple(['p3', 'p4', 's2']), pricedAt(3));
/** An Emerald triple that no search of the league has reached. */
const unsearched = (...names: readonly [string, string, string]): Triple => ({ entry: triple(names, { jewelType: 'Emerald' }) });
const sections = (): string[] => all('[data-craft-section]').map((section) => section.dataset['craftSection'] ?? '');
const UNAVAILABLE = 'The chances are not available. Reload the page to try again.';
const INTRODUCED = 'craft-introduction';
/** No chance yet, and the most that the missing prices can give. */
const upTo = (atMost: number): CraftChance => ({ share: 0, withoutRough: 0, atMost });
const NO_PRICE_REACHES = '1 of 2 Emerald triples have a price so far. No price so far reaches 0.25 div for this choice.';

describe('a type that is still being priced (E07-REQ-08, INV-25)', () => {
  it('stands below the ranked list with its heading, its count and its own ranks', async () => {
    await openCraft([
      RUBY,
      published(triple(['p1', 'p2', 's1'], { jewelType: 'Emerald' }), pricedAt(3)),
      unsearched('p1', 'p3', 's1'),
      unsearched('p1', 'p2', 's2'),
    ]);
    expect(new Set(rowsOf().map((row) => cellOf(row, 'type')))).toEqual(new Set(['Ruby']));
    expect(sections()).toEqual(['Emerald']);
    expect(texts('[data-craft-section] h2')).toEqual(['Emerald']);
    expect(craftText('type-still-priced')).toBe('1 of 3 Emerald triples have a price so far. These chances can still rise.');
    expect(rowsOf('Emerald').map((row) => cellOf(row, 'rank'))).toEqual(rowsOf('Emerald').map((_, index) => String(index + 1)));
    expect(hitsOf(rowsOf('Emerald')).some((text) => text?.startsWith('at least ') === true)).toBe(true);
    const [ranked, section] = [find('[data-craft-list="ranked"]'), find('[data-craft-section]')];
    expect((ranked?.compareDocumentPosition(section as Node) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    // The heading and the count do not scroll with the list.
    expect(all('[data-craft-list="Emerald"] h2')).toEqual([]);
  });

  it('keeps its heading and count without a row, also beside a type that has rows', async () => {
    await openCraft([RUBY, published(triple(['p7', 'p8', 's7'], { jewelType: 'Emerald' }), pricedAt(0.1)), unsearched('p7', 'p9', 's7')]);
    expect(rowsOf()).not.toEqual([]);
    expect(sections()).toEqual(['Emerald']);
    expect(statementKinds()).toEqual([INTRODUCED, 'types-apart', 'type-still-priced']);
    expect(craftText('types-apart')).toBe('Emerald is still being priced. It stands below this list.');
    choose('jewel-type', 'Emerald');
    // The section gives the reason, so no sentence blames the filters.
    expect(statementKinds()).toEqual([INTRODUCED, 'type-still-priced']);
    expect(craftText('type-still-priced')).toBe(NO_PRICE_REACHES);
    expect(all('[data-craft-list]')).toEqual([]);
  });
});

/** One triple with a price and one that waits. */
const half = (jewelType: 'Ruby' | 'Emerald'): Triple[] => [
  published(triple(['p1', 'p2', 's1'], { jewelType }), pricedAt(3)),
  { entry: triple(['p1', 'p3', 's1'], { jewelType }) },
];

describe('several types that are not complete', () => {
  it('stand in the order of the types, each with heading, count and list, and no state 55 above them', async () => {
    await openCraft([...half('Emerald'), ...half('Ruby'), { entry: triple(['p1', 'p2', 's1'], { jewelType: 'Sapphire' }) }]);
    expect(sections()).toEqual(['Ruby', 'Emerald', 'Sapphire']);
    expect(texts('[data-craft-section] h2')).toEqual(['Ruby', 'Emerald', 'Sapphire']);
    expect(statementKinds()).toEqual([INTRODUCED, 'type-still-priced', 'type-still-priced', 'type-without-price']);
    expect([...(find('[data-craft-section="Ruby"]')?.children ?? [])].map(({ tagName }) => tagName)).toEqual(['H2', 'P', 'DIV']);
    expect(all('[data-craft-list]').map((list) => [list.getAttribute('aria-label'), list.tabIndex])).toEqual([['Ruby', 0], ['Emerald', 0]]);
  });

  it('follow the switch', async () => {
    await openCraft(half('Ruby'));
    expect(rowsOf('Ruby').every((row) => buyOf(row).includes(' + '))).toBe(true);
    choose('craft-list', 'singles');
    expect(rowsOf('Ruby').map((row) => buyOf(row))).toContain('Increased p1');
  });
});

describe('a type that cannot have the choice', () => {
  const RUBY_ALONE = published(triple(['p1', 'p2', 's1'], { archetypeTags: ['sword'] }), pricedAt(3));
  const HALF = [published(triple(['p1', 'p3', 's1'], { jewelType: 'Emerald' }), pricedAt(3)), unsearched('p1', 'p3', 's3')];

  it('leaves with its section, for a build and for a modifier of another type', async () => {
    await openCraft([RUBY_ALONE, ...HALF]);
    expect(sections()).toEqual(['Emerald']);
    pick('archetype', 'sword');
    expect(sections()).toEqual([]);
    pick('archetype', 'sword');
    pick('modifiers', statId('p2'));
    expect(sections()).toEqual([]);
    pick('modifiers', statId('p2'), statId('p1'));
    expect(sections()).toEqual(['Emerald']);
  });
});

const emeraldOf = (names: readonly [string, string, string], tag: string): RareJewelTrackedEntry => triple(names, { jewelType: 'Emerald', archetypeTags: [tag] });

describe('a half-priced type under two choices', () => {
  const HALF = [
    published(emeraldOf(['p1', 'p2', 's1'], 'bow'), pricedAt(3)),
    { entry: emeraldOf(['p3', 'p4', 's2'], 'mace') },
    { entry: emeraldOf(['p5', 'p6', 's3'], 'bow') },
  ];

  it('stays without a row while one triple has both modifiers, with its reason and no state 55', async () => {
    await openCraft(HALF);
    pick('modifiers', statId('p3'), statId('s2'));
    expect(statementKinds()).toEqual([INTRODUCED, 'type-still-priced']);
    expect(craftText('type-still-priced')).toContain('1 of 3 Emerald triples have a price so far. No price so far reaches 0.25 div');
  });

  it('stays when the two modifiers stand only in different triples: the craft can add the rest of either', async () => {
    await openCraft(HALF);
    pick('modifiers', statId('p3'), statId('s3'));
    expect(statementKinds()).toEqual([INTRODUCED, 'type-still-priced']);
  });

  it('leaves when the build and the modifier stand only in different triples', async () => {
    await openCraft(HALF);
    pick('modifiers', statId('p3'));
    pick('archetype', 'bow');
    expect(statementKinds()).toEqual([INTRODUCED, 'every-build', 'no-match']);
    pick('archetype', 'bow', 'mace');
    expect(statementKinds()).toEqual([INTRODUCED, 'every-build', 'type-still-priced']);
  });

  it('keeps its rows for a modifier that stands in no triple', async () => {
    const pairWith = { statIds: [statId('p9'), statId('s1')], hit: sure(0.2), jackpot: sure(0) };
    await openCraft([...HALF, { entry: triple(['p9', 'p1', 's1']) }], ({ jewelType, threshold }) => ({
      jewelType,
      threshold,
      singles: [],
      pairs: jewelType === 'Emerald' ? [pairWith] : [],
    }));
    pick('modifiers', statId('p9'));
    expect(sections()).toContain('Emerald');
    expect(rowsOf('Emerald').map((row) => buyOf(row))).toEqual(['Increased p9 + Increased s1']);
  });
});

describe('a type without a price (state 74)', () => {
  it('shows its sentence and no list', async () => {
    await openCraft([RUBY, unsearched('p1', 'p2', 's1')]);
    expect(rowsOf()).not.toEqual([]);
    expect(craftText('type-without-price')).toBe('Emerald has no prices yet.');
    expect(craftText('types-apart')).toBe('Emerald has no prices yet. It stands below this list.');
    expect(rowsOf('Emerald')).toEqual([]);
  });

  it('gives no state 55 when it is the one type on the page', async () => {
    await openCraft([RUBY, unsearched('p1', 'p2', 's1')]);
    choose('jewel-type', 'Emerald');
    expect(statementKinds()).toEqual([INTRODUCED, 'type-without-price']);
  });

  it('gives no state 55 for a build of a type without a price, and gives it for a choice that no type has', async () => {
    await openCraft([RUBY, { entry: triple(['p1', 'p2', 's1'], { jewelType: 'Emerald', archetypeTags: ['bow'] }) }]);
    pick('archetype', 'bow');
    expect(statementKinds()).toEqual([INTRODUCED, 'every-build', 'type-without-price']);
    closePage();
    await openCraft([RUBY, published(triple(['p7', 'p8', 's7'], { jewelType: 'Emerald', archetypeTags: ['bow'] }), pricedAt(3))]);
    pick('archetype', 'bow');
    pick('modifiers', statId('p1'));
    expect(statementKinds()).toEqual([INTRODUCED, 'every-build', 'no-match']);
  });

  it('leaves state 55 to a later type that has prices', async () => {
    await openCraft([{ entry: triple(['p1', 'p2', 's1']) }, published(triple(['p1', 'p2', 's1'], { jewelType: 'Emerald' }), pricedAt(0.1))]);
    expect(statementKinds()).toEqual([INTRODUCED, 'no-match', 'type-without-price']);
  });

  it('stands beside state 55 when a type with prices has no row', async () => {
    await openCraft([RUBY, unsearched('p1', 'p2', 's1')]);
    await setThreshold('2');
    pick('modifiers', statId('p1'));
    worker('chances').answerAll(({ jewelType, threshold }) => ({
      jewelType,
      threshold,
      singles: [],
      pairs: [{ statIds: [statId('p1'), statId('s1')], hit: upTo(jewelType === 'Emerald' ? 0.5 : 0), jackpot: upTo(0) }],
    }));
    expect(craftText('no-match')).toBe('Nothing matches these filters at 2.00 div.');
    expect(statementKinds()).toEqual([INTRODUCED, 'no-match', 'type-without-price']);
  });
});

describe('the states without a list (E07-REQ-09)', () => {
  it('shows state 53 alone when no type has a price', async () => {
    await openCraft([published(triple(['p1', 'p2', 's1']), pricedAt(5, { league: OLD_LEAGUE }))]);
    pick('modifiers', statId('p1'), statId('p2'), statId('s1'));
    expect(texts('[data-craft]')).toEqual([`No triple has a price from ${TEST_LEAGUE} yet.`]);
  });

  it('shows states 61 and 62 from the third modifier on, and the list again without them', async () => {
    await openCraft([RUBY, OTHER_RUBY]);
    const { length } = worker('chances').requests;
    pick('modifiers', statId('p1'), statId('p2'), statId('s1'));
    expect(texts('[data-craft]')).toEqual(['A magic jewel holds at most two modifiers. For three, see the Leaderboard.']);
    pick('modifiers', statId('s2'));
    expect(texts('[data-craft]')).toEqual(['A magic jewel holds at most two modifiers. For four, see Jackpots.']);
    pick('modifiers', statId('p3'));
    expect(texts('[data-craft]')).toEqual(['No jewel can have all of these modifiers.']);
    pick('modifiers', statId('p2'), statId('p3'), statId('s2'));
    expect(rowsOf().map((row) => buyOf(row))).toEqual(['Increased p1 + Increased s1']);
    expect(worker('chances').requests).toHaveLength(length);
  });

  it('shows state 76 for two modifiers in the list of single modifiers, and the row in Pairs', async () => {
    await openCraft([RUBY]);
    pick('modifiers', statId('p1'), statId('s1'));
    expect(rowsOf()).toHaveLength(1);
    choose('craft-list', 'singles');
    expect(texts('[data-craft]')).toEqual(['This list shows one modifier at a time. For both modifiers, choose Pairs.']);
    pick('modifiers', statId('s1'), statId('p2'));
    expect(statementKinds()).toEqual(['no-magic-jewel']);
    choose('craft-list', 'pairs');
    expect(statementKinds()).toEqual(['no-magic-jewel']);
    choose('craft-list', 'singles');
    expect(find('[data-craft]')?.style.maxWidth).toContain('100vw');
  });

  it('shows state 55 by the list on screen, not by the other one', async () => {
    const pair = { statIds: [statId('p1'), statId('s1')], hit: sure(0.5), jackpot: sure(0) };
    await openCraft([RUBY], invented([pair]));
    expect(statementKinds()).toEqual([INTRODUCED]);
    choose('craft-list', 'singles');
    expect(statementKinds()).toEqual([INTRODUCED, 'single-alone', 'no-match']);
  });

  it('tells two modifiers that no magic jewel can hold (75) from two that only give no hit (55)', async () => {
    await openCraft([published(triple(['p1', 'p2', 's1']), pricedAt(0.1)), OTHER_RUBY]);
    pick('modifiers', statId('p1'), statId('p2'));
    expect(statementKinds()).toEqual(['no-magic-jewel']);
    pick('modifiers', statId('p2'), statId('s1'));
    expect(statementKinds()).toEqual([INTRODUCED, 'no-match']);
  });

  it('shows state 75 for a prefix and a suffix that exclude each other, and for two Jewel Types', async () => {
    const emerald = published(triple(['p5', 'p6', 's5'], { jewelType: 'Emerald' }), pricedAt(3));
    await openCraft([RUBY, emerald], chancesWithout([statId('p1'), statId('s1')]));
    pick('modifiers', statId('p1'), statId('s1'));
    expect(statementKinds()).toEqual(['no-magic-jewel']);
    pick('modifiers', statId('s1'), statId('s5'));
    expect(statementKinds()).toEqual(['no-magic-jewel']);
  });

  it('shows state 55 at the limit of the list for a filter that leaves no row', async () => {
    await openCraft([published(triple(['p1', 'p2', 's1']), pricedAt(0.1))]);
    pick('modifiers', statId('p1'), statId('s1'));
    expect(statementKinds()).toEqual([INTRODUCED, 'no-match']);
    await setThreshold('2');
    expect(craftText('no-match')).toBe('Nothing matches these filters at 0.25 div.');
  });
});

describe('chances that do not arrive (state 72)', () => {
  it('shows when the worker cannot start, and the other views work', async () => {
    refuseWorker();
    await openMode([RUBY]);
    choose('view', 'craft');
    expect(texts('[data-craft]')).toEqual([UNAVAILABLE]);
    choose('view', 'leaderboard');
    expect(all('[data-triple-row]')).toHaveLength(1);
  });

  it.each([
    ['before a list', false],
    ['after a list', true],
  ])('replaces everything %s, and leaves the strip alone', async (_when, hasList) => {
    await openMode([RUBY]);
    choose('view', 'craft');
    if (hasList) {
      worker('chances').answerAll((request) => ({ jewelType: request.jewelType, threshold: request.threshold, singles: [], pairs: [] }));
    }
    worker('chances').fail();
    expect(texts('[data-craft]')).toEqual([UNAVAILABLE]);
    expect(find('[data-stash-strip]')).toBeDefined();
    expect(texts('[data-stash-line]')).not.toContain(SEARCHES_UNAVAILABLE);
  });
});
