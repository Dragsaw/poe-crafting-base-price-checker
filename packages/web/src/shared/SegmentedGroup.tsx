import './segmented.css';

import type { JSX } from 'react';

import { colors, headerControls, px, rounded, typeStyle } from '../theme/tokens';

/** `{components.recipe-toggle}.segment` and `{components.level-toggle}.segment`: padding and radius. */
const SEGMENT_BOX = {
  padding: `${px(headerControls.segmentPadY)} ${px(headerControls.segmentPadX)}`,
  borderRadius: rounded.segment,
} as const;

/**
 * `{components.column-header}.unitControl`: the same setting look, set in the column-header role
 * so it fits the header's height; weight, not colour alone, marks the active segment (NFR-10).
 */
const COLUMN_LOOK = {
  frame: { padding: px(headerControls.framePadding) },
  segment: { padding: `${px(headerControls.columnSegmentPadY)} ${px(headerControls.columnSegmentPadX)}`, borderRadius: rounded.segment, fontWeight: 500 },
  active: 650,
} as const;

const HEADER_LOOK = {
  frame: { ...typeStyle('control'), padding: px(headerControls.framePadding) },
  segment: SEGMENT_BOX,
  active: 600,
} as const;

/** One segment: the value it sets and the word it prints. */
export interface Segment {
  readonly id: string;
  readonly word: string;
}

/**
 * A segmented control with no animated indicator (EXPERIENCE.md, no `SegmentedControl`). The active segment is a
 * `<span aria-current>` at weight 600, so it is no target and its state is not carried by colour alone (NFR-10).
 */
export function SegmentedGroup({
  name,
  label,
  segments,
  activeId,
  onChange,
  look = 'header',
  isInert = false,
}: {
  /** Names the data attributes: `data-<name>-options` on the frame, `data-<name>-option` on each segment. */
  readonly name: string;
  readonly label: string;
  readonly segments: readonly Segment[];
  readonly activeId: string;
  readonly onChange: (id: string) => void;
  /** `column` sets the group in the column-header role (`{components.column-header}.unitControl`). */
  readonly look?: 'header' | 'column';
  /** Paints the group with no target, as the skeleton does before the list exists (state 22). */
  readonly isInert?: boolean;
}): JSX.Element {
  const box = look === 'column' ? COLUMN_LOOK : HEADER_LOOK;
  return (
    <div
      {...{ [`data-${name}-options`]: '' }}
      role="group"
      aria-label={label}
      style={{
        ...box.frame,
        display: 'inline-flex',
        background: colors.surface,
        border: `1px solid ${colors['line-strong']}`,
        borderRadius: rounded.control,
      }}
    >
      {segments.map((segment) => {
        const data = { [`data-${name}-option`]: segment.id };
        return segment.id === activeId ? (
          <span key={segment.id} {...data} data-active="" aria-current="true" className="fg-segment" style={{ ...box.segment, fontWeight: box.active }}>
            {segment.word}
          </span>
        ) : (
          <button
            key={segment.id}
            type="button"
            {...data}
            data-inactive=""
            disabled={isInert}
            className="fg-segment"
            style={box.segment}
            onClick={() => {
              onChange(segment.id);
            }}
          >
            {segment.word}
          </button>
        );
      })}
    </div>
  );
}
