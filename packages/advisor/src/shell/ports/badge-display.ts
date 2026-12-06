import type { BadgeContent } from '../../domain/badge-content.ts';

/** A fixed set of pre-created Badge windows, addressed by slot (AD-35). */
export interface BadgeDisplayPort {
  readonly size: number;
  /**
   * Shows the slot at the cursor without focus and resolves with the monotonic time its renderer
   * reported the paint, or `undefined` when a later show of the same slot superseded it.
   */
  show(slot: number, content: BadgeContent): Promise<number | undefined>;
  hide(slot: number): void;
}
