import { afterEach, describe, expect, it } from 'vitest';

import { COLLAPSE_COPY, expandCopy } from '../list/RankedList';
import { closePage, find } from '../mode/test-support';
import { TEST_LEAGUE } from '../test-support/artifact-server';
import { blur, typeInto } from '../test-support/threshold-input';
import {
  chosenModifiersText,
  COHERENCE_MEANING,
  coherenceText,
  inferredText,
  JACKPOT_STATEMENT,
  LIFT_MEANING,
  liftText,
  LOW_LIFT_WARNING,
  modeStatement,
  NO_LIFT,
  roughPricesReason,
  SCARCE_CONTROL,
  SCARCE_WARNING,
  scarceCountText,
  scoreText,
  tradeSearchLabel,
} from './mode-copy';
import {
  cellOf,
  choose,
  clickOn,
  jackpotRows,
  OLD_LEAGUE,
  openJackpots,
  openMode,
  pick,
  pricedAt,
  pricedSet,
  scarceControl,
  setNames,
  setOf,
  statement,
  statId,
  texts,
  triple,
  type Triple,
} from './test-support';

const experience = Object.values(
  import.meta.glob<string>('../../../../docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
)[0];

afterEach(() => {
  closePage();
  localStorage.clear();
});

const UNLISTED = { state: 'no-listings' } as const;
const UNSEARCHED: Triple = { entry: triple(['p7', 'p8', 's7']) };
const FULL = pricedSet([1, 1, 1, 1]);
/** Its prices are above those of `FULL`. */
const SCARCE = setOf([pricedAt(9), pricedAt(9), UNLISTED, pricedAt(9)], { id: 'b' });
const NO_MATCH = 'Nothing matches these filters at 0.25 div.';
const [P1, P2, S1, S2] = setNames().map((name) => statId(name));

const kinds = (): (string | undefined)[] => [...(find('[data-frame]')?.querySelectorAll<HTMLElement>('[data-list-statement]') ?? [])].map((line) => line.dataset['listStatement']);
const ofKind = (kind: string): string | undefined => find(`[data-list-statement="${kind}"]`)?.textContent;
const expandControl = (): HTMLElement | undefined => find('[data-expand-affordance="jackpots"]');
const coverage = (): (string | undefined)[] => jackpotRows().map((row) => cellOf(row, 'inferred')?.slice(0, 'inferred 4/4'.length));

const parts = (): boolean[] => ['[data-triple-row]', '[data-anchor-row]', '[data-jackpot-row]', '[data-option="scarce"]'].map((part) => find(part) !== undefined);
const scarceSets = (count: number): Triple[] => Array.from({ length: count }, (_, index) => setOf([pricedAt(9), pricedAt(9), UNLISTED, pricedAt(9)], { id: `q${String(index)}` })).flat();
const fullSets = (count: number): Triple[] => Array.from({ length: count }, (_, index) => pricedSet([1, 1, 1, 1], { id: `f${String(index)}` })).flat();

/** `N of M` in the words of state 63. */
const withoutSets = (priced: number, active: number): string =>
  `${String(priced)} of ${String(active)} triples have a price from ${TEST_LEAGUE} so far. No set has four usable prices yet.`;

describe('the statement above the rows (INV-10)', () => {
  it('shows while there are rows, and only then', async () => {
    await openJackpots(FULL);
    expect(kinds()).toEqual(['inferred']);
    expect(ofKind('inferred')).toBe(JACKPOT_STATEMENT);
    const [row] = jackpotRows();
    const line = find('[data-list-statement="inferred"]');
    expect(row !== undefined && line !== undefined && (line.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0).toBe(true);
    pick('modifiers', statId('p1'), statId('p2'));
    expect(kinds()).toEqual(['inferred']);
    choose('view', 'leaderboard');
    expect(kinds()).toEqual([]);
  });

  it('does not show above an empty list', async () => {
    await openJackpots(SCARCE);
    expect(jackpotRows()).toEqual([]);
    expect(kinds()).toEqual(['no-match']);
  });
});

describe('the parts of each view', () => {
  it('shows one list, and the scarce control in Jackpots alone', async () => {
    await openMode(FULL);
    expect(parts()).toEqual([true, false, false, false]);
    choose('view', 'synergy');
    expect(parts()).toEqual([false, true, false, false]);
    choose('view', 'jackpots');
    expect(parts()).toEqual([false, false, true, true]);
  });
});

describe('the count of scarce sets', () => {
  it.each([
    [2, 2, '2 sets with one unlisted triple follow the 2 full sets.'],
    [1, 2, '1 set with one unlisted triple follows the 2 full sets.'],
    [2, 1, '2 sets with one unlisted triple follow the 1 full set.'],
    [0, 2, 'No set with one unlisted triple follows the 2 full sets.'],
    [0, 1, 'No set with one unlisted triple follows the 1 full set.'],
    [2, 0, '2 sets with one unlisted triple, and no full set.'],
    [1, 0, '1 set with one unlisted triple, and no full set.'],
  ])('counts %i scarce and %i full sets, directly above the rows', async (scarce, full, words) => {
    await openJackpots([...scarceSets(scarce), ...fullSets(full)]);
    expect(ofKind('scarce-count')).toBeUndefined();
    clickOn(scarceControl());
    expect(kinds()).toEqual(['inferred', 'scarce-count']);
    expect(ofKind('scarce-count')).toBe(words);
  });

  it('counts past the 20 rows on screen, follows the filters, and goes with the last row', async () => {
    await openJackpots([...scarceSets(3), ...fullSets(25)]);
    clickOn(scarceControl());
    expect(jackpotRows()).toHaveLength(20);
    expect(ofKind('scarce-count')).toBe('3 sets with one unlisted triple follow the 25 full sets.');
    pick('modifiers', statId('p1q0'));
    expect(ofKind('scarce-count')).toBe('1 set with one unlisted triple, and no full set.');
    pick('modifiers', statId('p1f0'));
    expect(kinds()).toEqual(['no-match']);
  });
});

describe('the scarce control', () => {
  it('shows its tick, and hides the scarce rows again on a second click', async () => {
    await openJackpots([...FULL, ...SCARCE]);
    clickOn(scarceControl());
    expect([scarceControl()?.checked, jackpotRows().length]).toEqual([true, 2]);
    clickOn(scarceControl());
    expect([scarceControl()?.checked, jackpotRows().length]).toEqual([false, 1]);
  });

  it('is off at first, adds the scarce rows after the full ones, and is off again after a reload (INV-8)', async () => {
    const triples = [...FULL, ...SCARCE];
    await openJackpots(triples);
    expect(find('[data-view-bar]')?.textContent).toContain(SCARCE_CONTROL);
    expect(scarceControl()?.checked).toBe(false);
    expect(coverage()).toEqual(['inferred 4/4']);
    clickOn(scarceControl());
    expect(coverage()).toEqual(['inferred 4/4', 'inferred 3/4']);
    choose('view', 'synergy');
    expect(scarceControl()).toBeUndefined();
    choose('view', 'jackpots');
    expect(coverage()).toEqual(['inferred 4/4', 'inferred 3/4']);
    closePage();
    await openJackpots(triples);
    expect(scarceControl()?.checked).toBe(false);
    expect(coverage()).toEqual(['inferred 4/4']);
  });

  it.each([
    ['is pruned (INV-20)', setOf([pricedAt(1), pricedAt(1), UNLISTED, pricedAt(1)], { over: [undefined, undefined, { status: 'pruned', prunedReason: 'no market' }] })],
    ['has a price of another league (INV-12)', pricedSet([1, 1, 5, 1], { priceOptions: [undefined, undefined, { league: OLD_LEAGUE }] })],
  ])('gives no row, off or on, to a set whose triple %s', async (_name, triples) => {
    await openJackpots(triples);
    expect(jackpotRows()).toEqual([]);
    clickOn(scarceControl());
    expect(jackpotRows()).toEqual([]);
  });
});

describe('the filters', () => {
  it('shows a mixed set only with no archetype chosen', async () => {
    const [fire, cold] = [{ archetypeTags: ['fire'] }, { archetypeTags: ['cold'] }];
    await openJackpots([...pricedSet([2, 2, 2, 2], { over: [fire, cold, fire, cold] }), ...pricedSet([1, 1, 1, 1], { id: 'b', over: [fire, fire, fire, fire] })]);
    expect(jackpotRows()).toHaveLength(2);
    pick('archetype', 'fire');
    expect(jackpotRows().map((row) => cellOf(row, 'score'))).toEqual(['score 1.00 div']);
    pick('archetype', 'fire');
    expect(jackpotRows()).toHaveLength(2);
  });

  it('shows 20 of 45 rows, then all, and state 55 for a filter with no match', async () => {
    await openJackpots(Array.from({ length: 45 }, (_, index) => pricedSet([1, 1, 1, 1], { id: `n${String(index)}` })).flat());
    expect(jackpotRows()).toHaveLength(20);
    expect(expandControl()?.textContent).toBe(expandCopy(25));
    clickOn(expandControl());
    expect(jackpotRows()).toHaveLength(45);
    expect(expandControl()?.textContent).toBe(COLLAPSE_COPY);
    pick('modifiers', statId('p1n0'), statId('p1n1'));
    expect(jackpotRows()).toEqual([]);
    expect(kinds()).toEqual(['no-match']);
    expect(statement()).toBe(NO_MATCH);
  });
});

describe('state 63', () => {
  const PARTIAL = setOf([pricedAt(1), pricedAt(1), undefined, undefined]);

  it('takes the place of state 55 while the first pass runs and no set is complete', async () => {
    await openJackpots(PARTIAL);
    expect(kinds()).toEqual(['no-complete-set']);
    expect(statement()).toBe(withoutSets(2, 4));
    choose('view', 'leaderboard');
    expect(kinds()).toEqual(['first-pass']);
  });

  it('gives way to state 55 after the first pass', async () => {
    await openJackpots(setOf([pricedAt(1), pricedAt(1), UNLISTED, UNLISTED]));
    expect(statement()).toBe(NO_MATCH);
  });

  it('gives way to state 53', async () => {
    await openJackpots([UNSEARCHED]);
    expect(statement()).toBe(`No triple has a price from ${TEST_LEAGUE} yet.`);
  });

  it('gives way to state 55 when a filter hides a complete set', async () => {
    await openJackpots([...FULL, UNSEARCHED]);
    expect(kinds()).toEqual(['first-pass', 'inferred']);
    pick('modifiers', statId('p7'));
    expect(statement()).toBe(NO_MATCH);
  });

  it('gives way to state 55 when the Jewel Type hides a complete set', async () => {
    const emerald = { jewelType: 'Emerald' } as const;
    await openJackpots([...pricedSet([1, 1, 1, 1], { over: [emerald, emerald, emerald, emerald] }), UNSEARCHED]);
    expect(jackpotRows().map((row) => cellOf(row, 'type'))).toEqual(['Emerald']);
    choose('jewel-type', 'Ruby');
    expect(jackpotRows()).toEqual([]);
    expect(statement()).toBe(NO_MATCH);
  });

  it('gives way to state 55 when the threshold hides a complete set', async () => {
    await openJackpots([...pricedSet([0.1, 0.1, 0.1, 0.1]), UNSEARCHED]);
    expect(statement()).toBe(NO_MATCH);
  });

  it('gives way to state 55 when the archetype hides a complete mixed set', async () => {
    const [fire, cold] = [{ archetypeTags: ['fire'] }, { archetypeTags: ['cold'] }];
    await openJackpots([...pricedSet([1, 1, 1, 1], { over: [fire, cold, fire, cold] }), UNSEARCHED]);
    pick('archetype', 'fire');
    expect(statement()).toBe(NO_MATCH);
  });

  it('gives way to state 55 when the threshold hides a set of very low prices', async () => {
    await openJackpots([...pricedSet([0.01, 0.01, 0.01, 0.01]), UNSEARCHED]);
    expect(statement()).toBe(NO_MATCH);
  });

  it('goes before state 55 at the highest threshold too', async () => {
    await openJackpots(PARTIAL);
    const field = find('[data-threshold-figure] input') as HTMLInputElement;
    typeInto(field, '2');
    blur(field);
    expect(statement()).toBe(withoutSets(2, 4));
  });

  it('reads the sets under the same scarce choice', async () => {
    await openJackpots([...SCARCE, UNSEARCHED]);
    pick('modifiers', statId('p7'));
    expect(statement()).toBe(withoutSets(3, 5));
    clickOn(scarceControl());
    expect(statement()).toBe(NO_MATCH);
  });
});

describe('state 64', () => {
  it('shows from the third chosen modifier on, with or without a row, and in this view only', async () => {
    await openJackpots([...FULL, ...pricedSet([1, 1, 1, 1], { id: 'b' })]);
    pick('modifiers', String(P1), String(P2));
    expect(ofKind('chosen-modifiers')).toBeUndefined();
    pick('modifiers', String(S1));
    expect(kinds()).toEqual(['chosen-modifiers', 'inferred']);
    expect(ofKind('chosen-modifiers')).toBe('Shows the sets that hold all 3 chosen modifiers. A set has two prefixes and two suffixes.');
    pick('modifiers', String(S2));
    expect(jackpotRows()).toHaveLength(1);
    expect(kinds()).toEqual(['chosen-modifiers', 'inferred']);
    pick('modifiers', statId('p1b'));
    expect(jackpotRows()).toEqual([]);
    expect(kinds()).toEqual(['no-match', 'chosen-modifiers']);
    expect(ofKind('chosen-modifiers')).toBe('Shows the sets that hold all 5 chosen modifiers. A set has two prefixes and two suffixes.');
    choose('view', 'leaderboard');
    expect(ofKind('chosen-modifiers')).toBeUndefined();
  });
});

describe('the words', () => {
  it('are those of EXPERIENCE.md', () => {
    const counts = { active: 8, priced: 7, notYetSearched: 1, noListings: 0, unresolvable: 0 };
    const view = { hasRow: false, threshold: 0.25, isPastPairs: false, pastTriples: 0, isWithoutSets: true };
    const words = [
      JACKPOT_STATEMENT,
      SCARCE_CONTROL,
      SCARCE_WARNING,
      NO_LIFT,
      scoreText(1.23).replace('1.23', 'N.NN'),
      coherenceText(0.12).replace('12', 'NN'),
      inferredText(4),
      inferredText(3),
      `rough · ${roughPricesReason(2, 4).replace('2', 'N')}`,
      roughPricesReason(2, 3).replace('2', 'N').replace(' prices are old or thin', ''),
      liftText(1.23).replace('1.23', 'N.NN'),
      `${liftText(0.12).replace('12', 'NN')} · ${LOW_LIFT_WARNING}`,
      COHERENCE_MEANING,
      LIFT_MEANING,
      scarceCountText(7, 8).replace('7', 'N').replace('8', 'M'),
      scarceCountText(1, 8).replace('8', 'M'),
      scarceCountText(7, 1).replace('7', 'N'),
      scarceCountText(0, 8).replace('8', 'M'),
      scarceCountText(7, 0).replace('7', 'N'),
      chosenModifiersText(3).replace('3', 'N'),
      tradeSearchLabel('<Jewel Type>', '<modifiers>'),
      modeStatement(counts, '<league>', view)?.text.replace('7 of 8', 'N of M'),
    ];
    for (const word of words) {
      expect(experience).toContain(`\`${String(word)}\``);
    }
  });

  it('names the three views', async () => {
    await openMode(FULL);
    expect(texts('[data-view-option]')).toEqual(['Leaderboard', 'Synergy', 'Jackpots']);
  });
});
