import type { RareJewelSplit, RareJewelType } from '@poe/contracts';
import type { RareJewelUnpriced } from '@poe/core';
import type { CSSProperties, JSX } from 'react';

import { CombinationText } from '../list/expansion/CombinationText';
import { TradeLinkCell } from '../list/expansion/ExpansionLine';
import type { AffixPart, StatTexts } from '../list/combination-text';
import { tierOf } from '../list/display-rows';
import { RANK_EMPHASIS } from '../list/RankedRow';
import { tradeSearchHref } from '../list/trade-link';
import { JOINER } from '../shared/text';
import { colors, spacing, typeStyle } from '../theme/tokens';
import { CutText } from './CutText';
import { SPLIT_WORDS, tradeSearchLabel } from './mode-copy';
import { statText } from './mode-filters';

export const ROW_TONES = { tier: colors['text-secondary'], joiner: colors['text-tertiary'] } as const;

/** DESIGN.md `chase-cell.cutHover`. */
const CUT_TONES = { tier: colors['text-secondary'], joiner: colors['text-secondary'] } as const;

/** Wide enough for the label `Jewel Type`. */
export const TYPE_COLUMN = '80px';

/** The frame never gets narrower than `content-min`. This keeps a part inside a window that does. */
export const WITHIN_WINDOW = `calc(100vw - 2 * ${spacing.gutter})`;

export const TABULAR: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

/** One row of any list of the mode, on the grid that `columns` gives. */
export function rowStyle(columns: string, isLast: boolean): CSSProperties {
  return {
    display: 'grid',
    gridTemplateColumns: columns,
    columnGap: spacing['col-gap'],
    alignItems: 'center',
    height: spacing['row-height'],
    boxSizing: 'border-box',
    borderBottom: `1px solid ${isLast ? 'transparent' : colors.line}`,
  };
}

/** DESIGN.md `ranked-row`: the first ranks stand out. */
export const isTopRank = (index: number): boolean => tierOf(index + 1) === 1;

const emphasisOf = (index: number | undefined): (typeof RANK_EMPHASIS)[keyof typeof RANK_EMPHASIS] =>
  index !== undefined && isTopRank(index) ? RANK_EMPHASIS.emphasised : RANK_EMPHASIS.plain;

export function RankCell({ index }: { readonly index: number }): JSX.Element {
  const { rank, color } = emphasisOf(index);
  return (
    <div data-cell="rank" style={{ ...typeStyle('row-rank'), ...TABULAR, textAlign: 'right', fontWeight: rank, color }}>
      {index + 1}
    </div>
  );
}

/** A row without a rank gives no `index`. */
export function TypeCell({ jewelType, index }: { readonly jewelType: RareJewelType; readonly index?: number }): JSX.Element {
  return (
    <div data-cell="type" style={{ ...typeStyle('row-name'), fontWeight: emphasisOf(index).name, color: colors['rarity-rare'] }}>
      {jewelType}
    </div>
  );
}

/** A stat with no catalogue text prints its id in the verbatim register. */
export function statParts(statIds: readonly string[], stats: StatTexts): readonly AffixPart[] {
  return statIds.map((statId) => ({ text: statText(statId, stats), verbatim: !stats.has(statId) }));
}

export function modifierNames(statIds: readonly string[], stats: StatTexts): string {
  return statIds.map((statId) => statText(statId, stats)).join(JOINER);
}

export function ModifiersCell({ statIds, stats }: { readonly statIds: readonly string[]; readonly stats: StatTexts }): JSX.Element {
  const parts = statParts(statIds, stats);
  const fullText = (
    <span style={{ color: colors['rarity-magic'] }}>
      <CombinationText parts={parts} tones={CUT_TONES} />
    </span>
  );
  return (
    <div data-cell="modifiers" style={{ minWidth: 0 }}>
      <CutText name="modifiers" lines={2} fullText={fullText} style={{ ...typeStyle('chase'), color: colors['rarity-magic-dim'] }}>
        <CombinationText parts={parts} tones={ROW_TONES} />
      </CutText>
    </div>
  );
}

const NO_WRAP: CSSProperties = { whiteSpace: 'nowrap' };

/** Two lines: the cell is too narrow for both words. */
export function SplitCell({ split }: { readonly split: RareJewelSplit }): JSX.Element {
  const [first, second] = SPLIT_WORDS[split];
  return (
    <div data-cell="split" style={{ ...typeStyle('label'), color: colors['text-secondary'] }}>
      <span style={NO_WRAP}>{first}</span> <span style={NO_WRAP}>{second}</span>
    </div>
  );
}

/** What each row reads beside its triple. */
export interface RowContext {
  readonly stats: StatTexts;
  /** Archetype id to its name. */
  readonly archetypeNames: ReadonlyMap<string, string>;
  readonly activeLeague: string;
}

/** The link rule of AD-51, for a triple with or without a price. */
export function TripleLink({ row, context }: { readonly row: Pick<RareJewelUnpriced, 'entry' | 'lastSearchId' | 'lastSearchLeague'>; readonly context: Pick<RowContext, 'stats' | 'activeLeague'> }): JSX.Element {
  const { entry } = row;
  return (
    <TradeLinkCell
      href={tradeSearchHref({ ...row, status: entry.status }, context.activeLeague)}
      label={tradeSearchLabel(entry.jewelType, modifierNames(entry.statIds, context.stats))}
    />
  );
}
