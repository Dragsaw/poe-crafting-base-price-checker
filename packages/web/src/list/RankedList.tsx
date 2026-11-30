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

/** A branch's grown flag is stored by this key, so hiding one branch never hands its flag to the other. */
type BranchKey = 'single' | 'raw' | 'crafted';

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
  /** The active league, for the trade-link test. */
  readonly activeLeague: string;
  /** The live threshold and Craft Cost the EV tooltip states. */
  readonly note?: ExpectedValueNote;
  /** The unit control; without it the list shows every unit. */
  readonly control?: UnitControl;
}): JSX.Element {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [grown, setGrown] = useState<ReadonlySet<BranchKey>>(() => new Set());

  const toggle = useCallback((key: string) => {
    setOpen((current) => toggled(current, key));
  }, []);

  const whole = branches ?? [rows ?? []];
  const keys: readonly BranchKey[] = whole.length > 1 ? ['raw', 'crafted'] : ['single'];
  // A whole branch that drops to TOP_ROWS or fewer clears its grown flag, so a later rise opens
  // collapsed; a unit change alone never clears it (React adjust-state-during-render pattern).
  const stale = keys.filter((key, index) => grown.has(key) && (whole[index]?.length ?? 0) <= TOP_ROWS);
  if (stale.length > 0) {
    setGrown((current) => new Set([...current].filter((key) => !stale.includes(key))));
  }
  const unit = control?.unit ?? 'all';
  const shown = keys
    .map((key, index) => ({ key, rows: (whole[index] ?? []).filter((row) => isRowShown(unit, row)) }))
    // Under state 35 a narrowed view drops the other branch whole (state 35, Interaction 10).
    .filter((branch) => unit === 'all' || branch.rows.length > 0);
  const { measured, count } = useChaseCellCount();

  return (
    <div data-ranked-list="" ref={measured}>
      <ColumnHeader note={note} control={control} />
      {shown.map((branch, index) => (
        <Branch
          chaseCells={count}
          key={branch.key}
          rows={branch.rows}
          open={open}
          onToggle={toggle}
          grown={grown.has(branch.key)}
          onGrow={() => {
            setGrown((current) => toggled(current, branch.key));
          }}
          activeLeague={activeLeague}
          kind={branch.key === 'single' ? undefined : branch.key}
          isFinal={index === shown.length - 1}
        />
      ))}
    </div>
  );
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
