import type { JSX, ReactNode } from 'react';

import { colors, px, spacing, typeStyle } from '../theme/tokens';

/** `{components.header-bar}` layout: 22px between groups. */
export const HEADER_GROUP_GAP = 22;

/** `{components.header-bar}` layout: the league row sits this far above the controls row. */
export const HEADER_ROW_GAP = 8;

export type HeaderSlot = 'recipe' | 'level' | 'threshold' | 'filter' | 'sync';

/**
 * An empty slot's reserved width, measured in the browser at `{spacing.content-min}` against the
 * widest content: two recipes with a `10.00 div / craft` cost, `ilvl 79 82`, `3.00 div`, `Filter ▾` and `✕ 999 problems`.
 */
export const HEADER_SLOT_WIDTHS: Readonly<Record<HeaderSlot, number>> = {
  recipe: 296,
  level: 104,
  threshold: 242,
  filter: 65,
  sync: 134,
};

export const HEADER_SLOTS: readonly HeaderSlot[] = ['recipe', 'level', 'threshold', 'filter', 'sync'];

/** These slots hold their width in every state, so the controls beside them never move (state 22). */
const FIXED_SLOTS: ReadonlySet<HeaderSlot> = new Set(['filter', 'sync']);

/**
 * A filled slot sizes to its control. Only the threshold slot may shrink, its slider towards the floor,
 * should the controls row ever run short (DESIGN.md, *The header's width budget*).
 */
function slotSize(slot: HeaderSlot, isFilled: boolean): { readonly flex: string; readonly width?: string } {
  if (!isFilled || FIXED_SLOTS.has(slot)) {
    return { flex: `0 0 ${px(HEADER_SLOT_WIDTHS[slot])}`, width: px(HEADER_SLOT_WIDTHS[slot]) };
  }
  return { flex: slot === 'threshold' ? '0 1 auto' : '0 0 auto' };
}

/** `{components.header-bar}`: the one pinned region, the league row over the controls row. An empty slot keeps its width (state 43). */
export function HeaderBar({
  // A blank league keeps the row's height, so nothing moves at ready (state 22).
  league = '\u{A0}',
  controls = {},
}: {
  readonly league: string | undefined;
  readonly controls?: Partial<Record<HeaderSlot, ReactNode>>;
}): JSX.Element {
  return (
    <header
      data-header-bar=""
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 2,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: px(HEADER_ROW_GAP),
        height: spacing['header-height'],
        boxSizing: 'border-box',
        background: colors.ground,
        borderBottom: `1px solid ${colors['line-strong']}`,
        whiteSpace: 'nowrap',
      }}
    >
      <div
        data-league=""
        style={{
          ...typeStyle('eyebrow'),
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          color: colors['text-secondary'],
          textTransform: 'uppercase',
        }}
      >
        {league}
      </div>
      <div
        data-controls-row=""
        style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'flex-end', gap: px(HEADER_GROUP_GAP) }}
      >
        {HEADER_SLOTS.map((slot) => {
          const control = controls[slot];
          return (
            <div
              key={slot}
              data-slot={slot}
              aria-hidden={control === undefined ? 'true' : undefined}
              style={{ ...slotSize(slot, control !== undefined), display: 'flex', alignItems: 'center' }}
            >
              {control}
            </div>
          );
        })}
      </div>
    </header>
  );
}
