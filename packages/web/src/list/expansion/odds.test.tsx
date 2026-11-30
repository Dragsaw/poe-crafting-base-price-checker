import type { PriceTrust } from '@poe/contracts';
import { afterEach, describe, expect, it } from 'vitest';

import { mount, mountList, NOW, rowsIn, unmount } from '../../test-support/dom';
import { hover, leave } from '../../test-support/hover';
import { hoursBefore, priced, rawEntry } from '../../test-support/list-fixtures';
import { PageProvider } from '../../theme/PageProvider';
import type { AffixPart } from '../combination-text';
import type { ClassDisplayRow, CraftedCombination } from '../display-rows';
import { ClassExpansionPanel } from '../ExpansionPanel';
import { addsPerAttempt, ESTIMATED_ODDS_CONTEXT, ODDS_CUE, oddsText, SHARE_OF_PAYOUT, shareText } from '../format';
import { JOINER } from '../../shared/text';
import { NotCountedLine, PrunedLine } from './ExpansionLine';
import { click, linesIn } from './test-support';

afterEach(unmount);

describe('the odds text (EXPERIENCE.md Copy Deck)', () => {
  it.each([
    [1, '1 in 1'],
    [0.5, '1 in 2'],
    [1 / 2.46, '1 in 2.5'],
    [1 / 47.6, '1 in 48'],
    [1 / 4237, '1 in 4,200'],
    [1 / 10_840, '1 in 11,000'],
    // The carry: 9,950 rounds up a digit.
    [1 / 9950, '1 in 10,000'],
    [1 / 991_234, '1 in 990,000'],
    // Rounded first, so the carry reaches the million form.
    [1 / 999_600, '1 in 1M'],
    [1 / 1_234_567, '1 in 1.2M'],
    [1 / 33_800_000, '1 in 34M'],
  ])('prints p = %f as %s', (probability, text) => {
    expect(oddsText(probability)).toBe(text);
  });
});

describe('the share of the payout', () => {
  it.each([
    [1, 1, '100%'],
    [0.13, 0.56, '23%'],
    [0.004, 1, '< 1%'],
    [0.005, 1, '1%'],
    [0, 1, '0%'],
    [1, 0, '0%'],
  ])('prints %f of %f as %s', (contribution, gross, text) => {
    expect(shareText(contribution, gross)).toBe(text);
  });
});

const CURRENT: PriceTrust = { verdict: 'current', reasons: [] };
const affix = (text: string): readonly AffixPart[] => [{ text, verbatim: false }];

function line(key: string, overrides: Partial<CraftedCombination>): CraftedCombination {
  return { key, text: affix(`T1 ${key}`), status: 'active', price: 1, trust: CURRENT, isBelowThreshold: false, odds: undefined, entry: undefined, ...overrides };
}

const SUMMAND = line('summand', { price: 4, odds: { probability: 1 / 2600, contribution: 0.13, grossPayout: 0.56 } });
const BELOW = line('below', { price: 0.1, isBelowThreshold: true });
const PENDING = line('pending', { price: undefined, trust: { verdict: 'pending', reasons: [{ kind: 'never-synced' }] } });

function classRow(combinations: readonly CraftedCombination[], overrides: Partial<ClassDisplayRow> = {}): ClassDisplayRow {
  return {
    key: '["crafted","accessory.ring","Rings"]',
    numeral: 1,
    tier: 1,
    unit: 'class',
    label: 'Rings',
    itemLevel: 82,
    ev: { kind: 'figure', text: '0.53', negative: false },
    isJewel: false,
    trust: CURRENT,
    provenance: 'measured',
    chase: [],
    combinations,
    pruned: [],
    notCounted: [],
    ...overrides,
  };
}

function mountPanel(row: ClassDisplayRow): HTMLElement {
  return mount(
    <PageProvider>
      <ClassExpansionPanel row={row} activeLeague="Forbidden Rites" />
    </PageProvider>,
  );
}

const oddsOf = (view: HTMLElement): (string | null | undefined)[] =>
  linesIn(view).map((element) => element.querySelector('[data-cell="odds"]')?.textContent);

describe('the odds on an expansion line (FR-8)', () => {
  it('prints 1 in N on a summand, and nothing on a below-threshold or pending line', () => {
    const view = mountPanel(classRow([SUMMAND, BELOW, PENDING]));
    expect(oddsOf(view)).toEqual(['1 in 2,600', '', '']);
    expect(view.querySelectorAll('[data-odds]')).toHaveLength(1);
  });

  it('opens the odds tooltip: the share of the payout before Craft Cost, the odds, what the line adds', () => {
    const view = mountPanel(classRow([SUMMAND]));
    const odds = view.querySelector('[data-odds]');
    hover(odds);
    const tooltip = document.body.querySelector('[data-odds-tooltip]');
    expect(tooltip?.textContent).toBe(`23%${SHARE_OF_PAYOUT}${JOINER}1 in 2,600${JOINER}${addsPerAttempt('0.13')}`);
    expect(tooltip?.textContent).toBe('23% of the payout before Craft Cost · 1 in 2,600 · adds 0.13 div per attempt');
    leave(odds);
  });

  it('ends the context line with the odds cue only when a line prints odds', () => {
    const withOdds = mountPanel(classRow([SUMMAND, BELOW]));
    expect(withOdds.querySelector('[data-context-line]')?.textContent).toBe(`Rings${ODDS_CUE}`);
    unmount();
    const without = mountPanel(classRow([BELOW, PENDING]));
    expect(without.querySelector('[data-context-line]')?.textContent).toBe('Rings');
    expect(without.querySelector('[data-context-odds]')).toBeNull();
  });

  // EXPERIENCE.md *Estimated odds*: an uncostable ≈ pair has EV `—` but still prints odds, so ≈ stays for them.
  it('keeps the ≈ sentence on a uniform-prior row with EV — whose lines print odds', () => {
    const view = mountPanel(classRow([SUMMAND], { provenance: 'uniform-prior', ev: { kind: 'missing' } }));
    expect(view.querySelector('[data-context-line]')?.textContent).toBe(`Rings${JOINER} ${ESTIMATED_ODDS_CONTEXT}${ODDS_CUE}`);
    unmount();
    const withoutOdds = mountPanel(classRow([PENDING], { provenance: 'uniform-prior', ev: { kind: 'missing' } }));
    expect(withoutOdds.querySelector('[data-context-line]')?.textContent).toBe('Rings');
  });

  it('leaves the odds cell empty on a pruned and a not-counted line', () => {
    const view = mount(
      <PageProvider>
        <PrunedLine text={affix('T2 Gone')} reason="no market" />
        <NotCountedLine line={{ key: 'out', text: affix('T1 Out'), isPinned: false, reason: 'greater orbs can’t roll this at ilvl 82' }} />
      </PageProvider>,
    );
    const cells = [...view.querySelectorAll('[data-cell="odds"]')];
    expect(cells.map((cell) => cell.textContent)).toEqual(['', '']);
  });

  it('gives a Raw Base panel no odds and no cue', () => {
    const belt = rawEntry('Wide Belt');
    const view = mountList([belt], [priced(belt, 0.8, hoursBefore(NOW, 1))]);
    click(rowsIn(view)[0]);
    expect(oddsOf(view)).toEqual(['']);
    expect(view.querySelector('[data-context-odds]')).toBeNull();
  });

  // EXPERIENCE.md *Estimated odds*: the ≈ sentence covers the per-line odds; no line repeats ≈.
  it('states ≈ once, on the context line, never beside a line’s odds', () => {
    const view = mountPanel(classRow([SUMMAND], { provenance: 'uniform-prior' }));
    expect(view.querySelector('[data-context-line]')?.textContent).toBe(`Rings${JOINER} ${ESTIMATED_ODDS_CONTEXT}${ODDS_CUE}`);
    expect(view.querySelectorAll('svg[data-mark="estimate"]')).toHaveLength(1);
    expect(linesIn(view)[0]?.querySelector('svg[data-mark="estimate"]')).toBeNull();
    expect(linesIn(view)[0]?.textContent).not.toContain('≈');
  });
});
