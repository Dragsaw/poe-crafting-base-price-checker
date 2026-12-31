import type { JSX } from 'react';

import { SegmentedGroup } from '../shared/SegmentedGroup';
import { colors, modeSwitch, px, spacing } from '../theme/tokens';
import type { PageMode } from './page-mode';

/** EXPERIENCE.md, *Rare Jewels mode*, *Strings*: the segments, in order. */
export const MODE_SEGMENTS = [
  { id: 'crafting-bases', word: 'Crafting Bases' },
  { id: 'rare-jewels', word: 'Rare Jewels' },
] as const satisfies readonly { readonly id: PageMode; readonly word: string }[];

/** EXPERIENCE.md, *Rare Jewels mode*, *Strings*: the accessibility label. */
export const MODE_LABEL = 'Mode';

/** `{components.mode-switch}`: above the header bar and not sticky. It takes the box of the frame, so both lines meet. */
export function ModeSwitch({ mode, onChange }: { readonly mode: PageMode; readonly onChange: (mode: PageMode) => void }): JSX.Element {
  return (
    <div
      data-mode-switch=""
      style={{
        minWidth: spacing['content-min'],
        maxWidth: spacing['content-max'],
        boxSizing: 'border-box',
        padding: `0 ${spacing.gutter}`,
        margin: '0 auto',
        background: colors.ground,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          height: px(modeSwitch.height),
          boxSizing: 'border-box',
          borderBottom: `1px solid ${colors.line}`,
        }}
      >
        <SegmentedGroup
          name="mode"
          label={MODE_LABEL}
          segments={MODE_SEGMENTS}
          activeId={mode}
          onChange={(id) => {
            const chosen = MODE_SEGMENTS.find((segment) => segment.id === id);
            if (chosen !== undefined) {
              onChange(chosen.id);
            }
          }}
        />
      </div>
    </div>
  );
}
