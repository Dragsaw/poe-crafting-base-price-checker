import '../list/list.css';

import { useState, type CSSProperties, type JSX, type ReactNode } from 'react';

import type { StatTexts } from '../list/combination-text';
import { CombinationText } from '../list/expansion/CombinationText';
import { MarkPartsSlot } from '../list/row/MarkSlot';
import type { TrustParts } from '../list/row/trust-words';
import { colors, spacing, typeStyle } from '../theme/tokens';
import { ROW_TONES, rowStyle, statParts, TABULAR } from './row-cells';

/** Room above and below a name that wraps. The page sizes by `border-box`, so a line of one row stays at the minimum. */
const LINE_PAD = '4px';

export const FIGURE: CSSProperties = { ...typeStyle('line-text'), ...TABULAR, whiteSpace: 'nowrap' };

/** A figure and the slot of its mark, reserved on every row so the figures end at one x. */
export function MarkedFigure({ name, color, parts, children }: { readonly name: string; readonly color: string; readonly parts: TrustParts | undefined; readonly children: string }): JSX.Element {
  return (
    <div data-cell={name} style={{ ...FIGURE, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', color }}>
      <span>{children}</span>
      <MarkPartsSlot parts={parts} opens="above" />
    </div>
  );
}

const OPEN_BAR = `inset ${spacing['open-row-bar']} 0 0 ${colors.accent}`;

/** `rowStyle` for a row that opens. */
export function openingRowStyle(columns: string, isLast: boolean, isOpen: boolean): CSSProperties {
  // The shorthand, as `rowStyle` sets it: React clears a lone `borderBottomColor` to the text colour.
  return { ...rowStyle(columns, isLast), ...(isOpen && { borderBottom: '1px solid transparent', boxShadow: OPEN_BAR }) };
}

/** DESIGN.md `expansion-panel`: flush under its open row, with the row's bar. */
export function OpenPanel({ name, isLast, children }: { readonly name: string; readonly isLast: boolean; readonly children: ReactNode }): JSX.Element {
  return (
    <div
      {...{ [`data-${name}`]: '' }}
      style={{
        padding: `6px 0 14px ${spacing['expansion-indent']}`,
        background: colors.surface,
        borderBottom: isLast ? undefined : `1px solid ${colors.line}`,
        boxShadow: OPEN_BAR,
      }}
    >
      {children}
    </div>
  );
}

/** One line of an open row, led by its modifiers. A long name wraps, because it has no other place to show in full. */
export function PanelLine({ name, columns, statIds, stats, children }: {
  readonly name: string;
  readonly columns: string;
  readonly statIds: readonly string[];
  readonly stats: StatTexts;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div
      {...{ [`data-${name}`]: '' }}
      style={{
        display: 'grid',
        gridTemplateColumns: columns,
        columnGap: spacing['col-gap'],
        alignItems: 'center',
        minHeight: spacing['line-height-expansion'],
        padding: `${LINE_PAD} 0`,
        borderTop: `1px solid ${colors.line}`,
      }}
    >
      <div data-cell="combination" style={{ ...typeStyle('line-text'), color: colors['rarity-magic'] }}>
        <CombinationText parts={statParts(statIds, stats)} tones={ROW_TONES} />
      </div>
      {children}
    </div>
  );
}

/** The keys of the open rows. A row stays open while a filter hides it. */
export function useOpenRows(): readonly [ReadonlySet<string>, (key: string) => void] {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (key: string): void => {
    setOpen((current) => (current.has(key) ? current.difference(new Set([key])) : current.union(new Set([key]))));
  };
  return [open, toggle];
}
