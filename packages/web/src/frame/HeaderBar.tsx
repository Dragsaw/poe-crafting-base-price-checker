import type { JSX, ReactNode } from 'react';

import { colors, px, spacing, typeStyle } from '../theme/tokens';

/** EXPERIENCE.md, Copy Deck: *Header title*. */
export const HEADER_TITLE = 'Worth picking up';

/** `{components.header-bar}` layout: 22px between groups. */
export const HEADER_GROUP_GAP = 22;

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

/** The title's full width in Inter at `{typography.title}`, measured in the browser; it cuts below this (DESIGN.md width budget). */
export const HEADER_TITLE_WIDTH = 149;

/** The eyebrow the width budget plans for, `Forbidden Rites` in Inter (DESIGN.md, *The header's width budget*). */
export const HEADER_EYEBROW_BUDGET_WIDTH = 111;

export const HEADER_SLOTS: readonly HeaderSlot[] = ['recipe', 'level', 'threshold', 'filter', 'sync'];

/**
 * A filled threshold slot's flex-shrink. It dwarfs the brand block's 1, so a short bar takes the slider
 * to its floor before the eyebrow cuts (DESIGN.md, *The header's width budget*).
 */
export const THRESHOLD_SLOT_SHRINK = 1_000_000;

/** These slots hold their width in every state, so the controls beside them never move (state 22). */
const FIXED_SLOTS: ReadonlySet<HeaderSlot> = new Set(['filter', 'sync']);

/** A long league or title is cut, so the slots never leave the bar. */
const CUT = { overflow: 'hidden', textOverflow: 'ellipsis' } as const;

/**
 * A filled slot sizes to its control so the brand block takes the free space. A fixed slot holds its
 * width, start-aligned: its control only exists once loaded.
 */
function slotSize(slot: HeaderSlot, isFilled: boolean): { readonly flex: string; readonly width?: string } {
  if (!isFilled || FIXED_SLOTS.has(slot)) {
    return { flex: `0 0 ${px(HEADER_SLOT_WIDTHS[slot])}`, width: px(HEADER_SLOT_WIDTHS[slot]) };
  }
  return { flex: slot === 'threshold' ? `0 ${String(THRESHOLD_SLOT_SHRINK)} auto` : '0 0 auto' };
}

/** The league eyebrow over the title. */
function BrandBlock({ league }: { readonly league: string | undefined }): JSX.Element {
  return (
    <div
      data-brand=""
      style={{
        display: 'flex',
        flexDirection: 'column',
        // Before the league is known the brand block holds the budget eyebrow, so the slider does not jump at ready (state 22).
        flex: league === undefined ? `1 1 ${px(HEADER_EYEBROW_BUDGET_WIDTH)}` : '1 1 auto',
        minWidth: 0,
      }}
    >
      <span
        data-eyebrow=""
        style={{
          ...typeStyle('eyebrow'),
          ...CUT,
          display: 'block',
          color: colors['text-secondary'],
          textTransform: 'uppercase',
        }}
      >
        {league === undefined ? '\u{A0}' : league}
      </span>
      {/* The title adds no intrinsic width, so the brand block's flex base is the full eyebrow. */}
      <h1 style={{ ...typeStyle('title'), ...CUT, color: colors.text, margin: 0, contain: 'inline-size' }}>
        {HEADER_TITLE}
      </h1>
    </div>
  );
}

/** `{components.header-bar}`: the one pinned region. An empty slot keeps its width (state 43). */
export function HeaderBar({
  league,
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
        flexWrap: 'nowrap',
        alignItems: 'center',
        gap: px(HEADER_GROUP_GAP),
        height: spacing['header-height'],
        boxSizing: 'border-box',
        background: colors.ground,
        borderBottom: `1px solid ${colors['line-strong']}`,
        whiteSpace: 'nowrap',
      }}
    >
      <BrandBlock league={league} />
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
    </header>
  );
}
