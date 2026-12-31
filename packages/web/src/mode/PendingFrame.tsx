import type { JSX } from 'react';

import { Frame } from '../frame/Frame';
import { HeaderBar } from '../frame/HeaderBar';
import { SkeletonRows } from '../frame/RowSlots';

/** Rare Jewels while its code or a file loads: no control and no footer of Crafting Bases. */
export function PendingFrame(): JSX.Element {
  return (
    <Frame state="pending">
      <HeaderBar league={undefined} />
      <SkeletonRows />
    </Frame>
  );
}
