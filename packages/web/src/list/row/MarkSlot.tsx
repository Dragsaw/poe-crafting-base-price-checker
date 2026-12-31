import { Tooltip } from '@mantine/core';
import type { PriceTrust } from '@poe/contracts';
import type { JSX } from 'react';

import { VerdictMark } from '../../marks/marks';
import { spacing, typeStyle } from '../../theme/tokens';
import { markTooltipParts, type TrustParts } from './trust-words';
import { TrustWords } from './TrustWords';

/** Opens to the right of the mark, its top 6px above the mark's (DESIGN.md `mark-tooltip`); `above` is for a mark with no room there. */
const MARK_TOOLTIP = {
  right: { position: 'right-start', offset: { mainAxis: 6, crossAxis: -6 } },
  above: { position: 'top-end', offset: 6 },
} as const;

/** Always reserved, so every figure ends at one x; a current price renders no element (DESIGN.md `trust-mark`). */
export function MarkSlot({ trust, opens = 'right' }: { readonly trust: PriceTrust; readonly opens?: keyof typeof MARK_TOOLTIP }): JSX.Element {
  return <MarkPartsSlot parts={markTooltipParts(trust)} opens={opens} />;
}

/** The slot of a figure that rests on several prices, so it brings its own words. */
export function MarkPartsSlot({ parts, opens }: { readonly parts: TrustParts | undefined; readonly opens: keyof typeof MARK_TOOLTIP }): JSX.Element {
  return (
    <span
      data-mark-slot=""
      style={{
        ...typeStyle('mark'),
        flex: `0 0 ${spacing['mark-slot']}`,
        width: spacing['mark-slot'],
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      {parts === undefined ? undefined : (
        <Tooltip
          label={
            <span data-mark-tooltip={parts.verdict}>
              <TrustWords parts={parts} fontWeight={600} />
            </span>
          }
          {...MARK_TOOLTIP[opens]}
        >
          <span data-row-mark={parts.verdict} style={{ display: 'inline-flex', cursor: 'help' }}>
            <VerdictMark verdict={parts.verdict} />
          </span>
        </Tooltip>
      )}
    </span>
  );
}
