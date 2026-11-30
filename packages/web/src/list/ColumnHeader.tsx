import { Tooltip } from '@mantine/core';
import type { JSX } from 'react';

import { DENOMINATION } from '../shared/product';
import { SegmentedGroup } from '../shared/SegmentedGroup';
import {
  colors,
  COLUMN_HEADER_HEIGHT,
  floatingShadows,
  px,
  layout,
  rankedRowGrid,
  spacing,
  typeRoles,
  typeStyle,
} from '../theme/tokens';
import { cellStyle, ROW_COLUMNS, type RowColumn } from './row/grid';
import { ExpectedValueTooltipLabel, type ExpectedValueCost } from './row/ExpectedValueTooltip';
import { isUnitView, UNIT_CONTROL_LABEL, UNIT_SEGMENTS, type UnitView } from './ranked-list/unit-view';

/** EXPERIENCE.md Copy Deck, *Column headers*. The name column's label is the unit control (`UNIT_SEGMENTS`). */
export const COLUMN_LABELS: Readonly<Record<Exclude<RowColumn, 'name'>, string>> = {
  rank: '#',
  ev: `EV (${DENOMINATION})`,
  chase: 'Best combinations',
};

/** The unit control and what it reports to; the skeleton passes neither and paints it at `All`. */
export interface UnitControl {
  readonly unit: UnitView;
  readonly onUnitChange: (unit: UnitView) => void;
}

const SKELETON_UNIT: UnitControl = {
  unit: 'all',
  onUnitChange: () => {
    // The skeleton has no list to narrow yet.
  },
};

/** What the EV tooltip states: the live threshold and the active recipe's Craft Cost. */
export interface ExpectedValueNote {
  readonly threshold: number;
  readonly cost: ExpectedValueCost;
}

/** DESIGN.md `ev-tooltip`: the mark-tooltip shell, wider, padded, deeper and in the tooltip role. */
const EV_TOOLTIP_STYLES = {
  tooltip: {
    ...typeRoles.tooltip,
    width: '330px',
    padding: '10px 12px',
    boxShadow: floatingShadows['ev-tooltip'],
    color: colors.text,
    whiteSpace: 'normal',
    letterSpacing: 'normal',
    textTransform: 'none',
  },
} as const;

/** DESIGN.md `column-header.evLabel`: dotted underline and help cursor, the look of a hover explanation. */
function ExpectedValueLabel({ note }: { readonly note: ExpectedValueNote | undefined }): JSX.Element {
  if (note === undefined) {
    return (
      <span data-ev-label="" style={{ color: colors['text-secondary'] }}>
        {COLUMN_LABELS.ev}
      </span>
    );
  }
  return (
    <Tooltip
      label={<ExpectedValueTooltipLabel threshold={note.threshold} cost={note.cost} />}
      position="bottom-end"
      multiline
      styles={EV_TOOLTIP_STYLES}
    >
      <span
        data-ev-label=""
        style={{
          color: colors['text-secondary'],
          borderBottom: `1px dotted ${colors['text-tertiary']}`,
          cursor: 'help',
        }}
      >
        {COLUMN_LABELS.ev}
      </span>
    </Tooltip>
  );
}

function headerLabel(column: RowColumn, note: ExpectedValueNote | undefined, control: UnitControl): JSX.Element {
  if (column === 'ev') {
    return <ExpectedValueLabel note={note} />;
  }
  if (column === 'name') {
    return (
      <SegmentedGroup
        name="unit"
        label={UNIT_CONTROL_LABEL}
        look="column"
        isInert={control === SKELETON_UNIT}
        segments={UNIT_SEGMENTS}
        activeId={control.unit}
        onChange={(id) => {
          if (isUnitView(id)) {
            control.onUnitChange(id);
          }
        }}
      />
    );
  }
  return <>{COLUMN_LABELS[column]}</>;
}

// No artifact feeds the labels, so the skeleton paints them; only the EV tooltip waits for the data.
export function ColumnHeader({
  note,
  control = SKELETON_UNIT,
}: {
  readonly note?: ExpectedValueNote;
  readonly control?: UnitControl;
}): JSX.Element {
  return (
    <div
      data-column-header=""
      style={{
        ...typeStyle('column-header'),
        ...rankedRowGrid,
        height: COLUMN_HEADER_HEIGHT,
        boxSizing: 'border-box',
        marginTop: px(layout.columnHeaderMarginTop),
        borderBottom: `1px solid ${colors['line-strong']}`,
        color: colors['text-tertiary'],
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
      }}
    >
      {ROW_COLUMNS.map((column) => (
        <div
          key={column}
          data-header-cell={column}
          style={{ ...cellStyle(column), paddingRight: column === 'ev' ? spacing['mark-slot'] : undefined }}
        >
          {headerLabel(column, note, control)}
        </div>
      ))}
    </div>
  );
}
