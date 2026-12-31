import '../shared/affordance.css';

import { Fragment, useCallback, useState, type JSX } from 'react';

import { TOP_ROWS } from '../shared/product';
import { plural } from '../shared/text';
import { colors, glyphs, px, layout, typeStyle } from '../theme/tokens';
import { useChaseCellCount, type ChaseCellCount } from './ranked-list/chase-count';
import { ColumnHeader, type ExpectedValueNote, type UnitControl } from './ColumnHeader';
import type { ListBranches, ListRow } from './display-rows';
import { ClassExpansionPanel, RawExpansionPanel } from './ExpansionPanel';
import { RankedRow } from './RankedRow';
import { isRowShown } from './ranked-list/unit-view';

export function expandCopy(remaining: number): string {
  return `${glyphs.open} Read the remaining ${String(remaining)} ${plural(remaining, 'row', 'rows')}`;
}

export const COLLAPSE_COPY = `${glyphs.close} Show only the top ${String(TOP_ROWS)}`;

// The top-20 bound is a view slice after the recipe and unit filters (FR-5), per branch in state 35.
// Grown flags and the open set reset on reload but survive a dial or unit change, so a hidden open
// row reappears open (EXPERIENCE.md, Interactions 4 and 10).
export function RankedList({
  rows,
  branches,
  activeLeague,
  note,
  control,
}: {
  /** One branch: the list as `toDisplayRows` printed it. Ignored when `branches` is given. */
  readonly rows?: readonly ListRow[];
  /** The list's branches (`toListBranches`). */
  readonly branches?: ListBranches;
  /** The league the list shows (AD-19), for the trade-link test. */
  readonly activeLeague: string;
  /** The live threshold and Craft Cost the EV tooltip states. */
  readonly note?: ExpectedValueNote;
  /** The unit control; without it the list shows every unit. */
  readonly control?: UnitControl;
}): JSX.Element {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  // Grown flags by whole-branch position: the first keeps its flag when state 35 adds the second.
  const [grown, setGrown] = useState<ReadonlySet<number>>(() => new Set());

  const toggle = useCallback((key: string) => {
    setOpen((current) => toggled(current, key));
  }, []);

  const whole = branches ?? [rows ?? []];
  // A whole branch that drops to TOP_ROWS or fewer, or leaves, clears its grown flag, so a later rise
  // opens collapsed; a unit change alone never clears it (React adjust-state-during-render pattern).
  const stale = [...grown].filter((index) => (whole[index]?.length ?? 0) <= TOP_ROWS);
  if (stale.length > 0) {
    setGrown((current) => new Set([...current].filter((index) => !stale.includes(index))));
  }
  const unit = control?.unit ?? 'all';
  const shown = whole
    .map((branch, index) => ({ index, rows: branch.filter((row) => isRowShown(unit, row)) }))
    // Under state 35 a narrowed view drops the other branch whole (state 35, Interaction 10).
    .filter((branch) => unit === 'all' || branch.rows.length > 0);
  const { measured, count } = useChaseCellCount();

  return (
    <div data-ranked-list="" ref={measured}>
      <ColumnHeader note={note} control={control} />
      {shown.map((branch, index) => (
        <Branch
          chaseCells={count}
          key={branch.index}
          rows={branch.rows}
          open={open}
          onToggle={toggle}
          grown={grown.has(branch.index)}
          onGrow={() => {
            setGrown((current) => toggled(current, branch.index));
          }}
          activeLeague={activeLeague}
          kind={branchKind(whole.length, branch.index)}
          isFinal={index === shown.length - 1}
        />
      ))}
    </div>
  );
}

/** Set only in state 35, where the list holds two branches: the first is raw, the second crafted. */
function branchKind(count: number, index: number): 'raw' | 'crafted' | undefined {
  if (count <= 1) {
    return undefined;
  }
  return index === 0 ? 'raw' : 'crafted';
}

function toggled<T>(current: ReadonlySet<T>, key: T): ReadonlySet<T> {
  const next = new Set(current);
  if (!next.delete(key)) {
    next.add(key);
  }
  return next;
}

/** One branch of the list: its rows, bounded at the top 20, and its own grow affordance. */
function Branch({
  rows,
  open,
  onToggle,
  activeLeague,
  kind,
  chaseCells,
  isFinal,
  grown,
  onGrow,
}: {
  readonly rows: readonly ListRow[];
  readonly open: ReadonlySet<string>;
  readonly onToggle: (key: string) => void;
  readonly grown: boolean;
  readonly onGrow: () => void;
  readonly activeLeague: string;
  readonly chaseCells: ChaseCellCount;
  /** Set only in state 35, where the list holds two branches. */
  readonly kind: 'raw' | 'crafted' | undefined;
  /** The list's last branch: nothing follows it. */
  readonly isFinal: boolean;
}): JSX.Element {
  const remaining = rows.length - TOP_ROWS;
  const visible = grown ? rows : rows.slice(0, TOP_ROWS);
  // A closed row unmounts its panel, so the panel's own toggles start closed when it reopens (Interactions 3, 7).
  const expansionPanel = (row: ListRow, isLast: boolean): JSX.Element =>
    row.unit === 'raw' ? (
      <RawExpansionPanel key={row.key} row={row} activeLeague={activeLeague} last={isLast} />
    ) : (
      <ClassExpansionPanel key={row.key} row={row} activeLeague={activeLeague} last={isLast} />
    );

  return (
    <div data-list-branch={kind}>
      {visible.map((row, index) => {
        const isOpen = open.has(row.key);
        // Show-more is not a row; a raw branch followed by the crafted one keeps its rule (DESIGN.md *Density*).
        const isLast = index === visible.length - 1 && (isFinal || remaining > 0);
        return (
          <Fragment key={row.key}>
            <RankedRow row={row} open={isOpen} onToggle={onToggle} chaseCells={chaseCells} last={isLast} />
            {isOpen ? expansionPanel(row, isLast) : undefined}
          </Fragment>
        );
      })}
      {remaining > 0 ? (
        <div style={{ paddingTop: px(layout.expandPadTop) }}>
          <button
            type="button"
            data-expand-affordance=""
            className="fg-affordance"
            aria-expanded={grown}
            onClick={onGrow}
            style={{ ...typeStyle('trust'), color: colors.accent }}
          >
            {grown ? COLLAPSE_COPY : expandCopy(remaining)}
          </button>
        </div>
      ) : undefined}
    </div>
  );
}
