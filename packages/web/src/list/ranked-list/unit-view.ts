import type { Segment } from '../../shared/SegmentedGroup';
import type { ListRow } from '../display-rows';

/** Which ranked unit the list shows (EXPERIENCE.md, Interaction 10). Page reading state: never persisted. */
export type UnitView = 'all' | 'class' | 'raw';

/** EXPERIENCE.md Copy Deck, *Unit control*. */
export const UNIT_SEGMENTS: readonly (Segment & { readonly id: UnitView })[] = [
  { id: 'all', word: 'All' },
  { id: 'class', word: 'Item classes' },
  { id: 'raw', word: 'Bases' },
];

/** The control's group name. The header already has a `Filter` button, so no word here says "filter". */
export const UNIT_CONTROL_LABEL = 'Show';

export function isUnitView(id: string): id is UnitView {
  return UNIT_SEGMENTS.some((segment) => segment.id === id);
}

export function isRowShown(view: UnitView, row: ListRow): boolean {
  return view === 'all' || row.unit === view;
}
