import '../shared/affordance.css';

import { useState, type JSX } from 'react';

import { COLLAPSE_COPY, expandCopy } from '../list/RankedList';
import { TOP_ROWS } from '../shared/product';
import { colors, layout, px, typeStyle } from '../theme/tokens';

/** The first 20 rows and the control that shows the rest (PA-6). Each list grows alone. */
export function BoundedList<Row>({
  name,
  rows,
  children,
}: {
  readonly name: string;
  readonly rows: readonly Row[];
  /** Draws one row; `isLast` is true for the last row on screen, which draws no rule. */
  readonly children: (row: Row, index: number, isLast: boolean) => JSX.Element;
}): JSX.Element {
  const [isGrown, setGrown] = useState(false);
  const remaining = rows.length - TOP_ROWS;
  // A later rise opens collapsed, as in `RankedList` (React adjust-state-during-render pattern).
  if (isGrown && remaining <= 0) {
    setGrown(false);
  }
  const visible = isGrown ? rows : rows.slice(0, TOP_ROWS);
  return (
    <div data-bounded-list={name}>
      {visible.map((row, index) => children(row, index, index === visible.length - 1))}
      {remaining > 0 ? (
        <div style={{ paddingTop: px(layout.expandPadTop) }}>
          <button
            type="button"
            data-expand-affordance={name}
            className="fg-affordance"
            aria-expanded={isGrown}
            onClick={() => {
              setGrown(!isGrown);
            }}
            style={{ ...typeStyle('trust'), color: colors.accent }}
          >
            {isGrown ? COLLAPSE_COPY : expandCopy(remaining)}
          </button>
        </div>
      ) : undefined}
    </div>
  );
}
