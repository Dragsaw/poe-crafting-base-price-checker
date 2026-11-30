import type { CSSProperties, JSX, ReactNode } from 'react';

import { colors, px, spacing, typeStyle } from '../theme/tokens';

/** `{components.header-bar}` layout: 22px between groups. */
export const HEADER_GROUP_GAP = 22;

/** `{components.header-bar}` layout: the league row sits this far above the controls row. */
export const HEADER_ROW_GAP = 6;

export type HeaderSlot = 'recipe' | 'level' | 'threshold' | 'filter' | 'sync';

/**
 * An empty slot's reserved width, measured in the browser at `{spacing.content-min}` against the
 * widest content: two recipes with a `10.00 div / craft` cost, `ilvl 79 82`, `3.00 div`, `Filter ▾` and `Synced 365d ago ▾`.
 */
export const HEADER_SLOT_WIDTHS: Readonly<Record<HeaderSlot, number>> = {
  recipe: 296,
  level: 104,
  threshold: 242,
  filter: 65,
  sync: 137,
};

/** The league row's actions, after the league (DESIGN.md `header-bar.layout`). */
export const LEAGUE_ROW_SLOTS: readonly HeaderSlot[] = ['filter', 'sync'];

/** The settings the ranking reads, on the controls row. */
export const CONTROLS_ROW_SLOTS: readonly HeaderSlot[] = ['recipe', 'level', 'threshold'];

/** These slots hold their width in every state, so nothing beside them moves (state 22). */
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

const ROW: CSSProperties = { display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: px(HEADER_GROUP_GAP) };

function Slots({
  slots,
  controls,
}: {
  readonly slots: readonly HeaderSlot[];
  readonly controls: Partial<Record<HeaderSlot, ReactNode>>;
}): JSX.Element {
  return (
    <>
      {slots.map((slot) => {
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
    </>
  );
}

/**
 * `{components.header-bar}`: the one pinned region. The league row holds the league and the two actions;
 * the controls row holds the settings. An empty slot keeps its width (state 43).
 */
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
      <div data-league-row="" style={ROW}>
        <div
          data-league=""
          style={{
            ...typeStyle('eyebrow'),
            flex: '1 1 auto',
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            color: colors['text-secondary'],
            textTransform: 'uppercase',
          }}
        >
          {league}
        </div>
        <Slots slots={LEAGUE_ROW_SLOTS} controls={controls} />
      </div>
      <div data-controls-row="" style={{ ...ROW, justifyContent: 'flex-end' }}>
        <Slots slots={CONTROLS_ROW_SLOTS} controls={controls} />
      </div>
    </header>
  );
}
