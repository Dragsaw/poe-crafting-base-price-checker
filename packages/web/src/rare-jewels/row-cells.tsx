import type { RareJewelSplit, RareJewelType } from '@poe/contracts';
import type { CSSProperties, JSX } from 'react';

import { CombinationText } from '../list/expansion/CombinationText';
import type { StatTexts } from '../list/combination-text';
import { JOINER } from '../shared/text';
import { colors, spacing, typeStyle } from '../theme/tokens';
import { CutText } from './CutText';
import { SPLIT_WORDS } from './mode-copy';
import { statText } from './mode-filters';

const ROW_TONES = { tier: colors['rarity-magic-dim'], joiner: colors['text-tertiary'] } as const;

/** Wide enough for the label `Jewel Type`. */
export const TYPE_COLUMN = '80px';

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

export function RankCell({ index }: { readonly index: number }): JSX.Element {
  return (
    <div data-cell="rank" style={{ ...typeStyle('row-rank'), ...TABULAR, textAlign: 'right', color: colors['text-tertiary'] }}>
      {index + 1}
    </div>
  );
}

export function TypeCell({ jewelType }: { readonly jewelType: RareJewelType }): JSX.Element {
  return (
    <div data-cell="type" style={{ ...typeStyle('row-name'), color: colors['rarity-rare'] }}>
      {jewelType}
    </div>
  );
}

export function modifierNames(statIds: readonly string[], stats: StatTexts): string {
  return statIds.map((statId) => statText(statId, stats)).join(JOINER);
}

export function ModifiersCell({ statIds, stats }: { readonly statIds: readonly string[]; readonly stats: StatTexts }): JSX.Element {
  return (
    <div data-cell="modifiers" style={{ minWidth: 0 }}>
      <CutText name="modifiers" lines={2} fullText={modifierNames(statIds, stats)} style={{ ...typeStyle('chase'), color: colors['rarity-magic-dim'] }}>
        <CombinationText parts={statIds.map((statId) => ({ text: statText(statId, stats), verbatim: false }))} tones={ROW_TONES} />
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
