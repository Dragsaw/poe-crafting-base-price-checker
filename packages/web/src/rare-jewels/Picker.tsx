import type { CSSProperties, JSX } from 'react';

import { OpenSignMark } from '../marks/marks';
import { ShowMore } from '../shared/ShowMore';
import { JOINER } from '../shared/text';
import { colors, headerControls, layout, px, rounded, stacks, typeStyle } from '../theme/tokens';
import { CutText } from './CutText';
import { ANY } from './mode-copy';
import type { PickerGroup } from './mode-filters';

/** One width for both buttons, so a choice moves nothing: they share what the controls row leaves at 1000px. */
const PICKER_BUTTON_WIDTH = 200;

export type PickerName = 'archetype' | 'modifiers';

export interface PickerView {
  readonly name: PickerName;
  readonly label: string;
  readonly groups: readonly PickerGroup[];
  readonly chosen: readonly string[];
  /** Without an id, clears the choice. */
  readonly onPick: (id?: string) => void;
}

function chosenText({ groups, chosen }: PickerView): string {
  const texts = new Map(groups.flatMap(({ options }) => options.map(({ id, text }) => [id, text] as const)));
  return chosen.length === 0 ? ANY : chosen.map((id) => texts.get(id) ?? id).join(JOINER);
}

/** The look of `{components.sync-button}`: click to open. */
export function PickerButton({ picker, isOpen, onToggle }: { readonly picker: PickerView; readonly isOpen: boolean; readonly onToggle: () => void }): JSX.Element {
  const text = chosenText(picker);
  return (
    <button
      type="button"
      data-picker-button={picker.name}
      data-open={isOpen ? '' : undefined}
      aria-expanded={isOpen}
      className="fg-sync-button"
      onClick={onToggle}
      style={{
        ...typeStyle('label'),
        width: px(PICKER_BUTTON_WIDTH),
        boxSizing: 'border-box',
        padding: `${px(headerControls.syncPadY)} ${px(headerControls.syncPadX)}`,
        borderRadius: rounded.control,
        display: 'inline-flex',
        alignItems: 'center',
        gap: px(headerControls.openSignGap),
        textAlign: 'left',
      }}
    >
      <span>{picker.label}</span>
      <CutText name={picker.name} lines={1} fullText={text} style={{ flex: '1 1 auto', color: colors.text, wordBreak: 'break-all' }}>
        {text}
      </CutText>
      <OpenSignMark />
    </button>
  );
}

const PANEL: CSSProperties = {
  ...typeStyle('trust'),
  color: colors.text,
  background: colors.surface,
  borderBottom: `${px(layout.hairline)} solid ${colors['line-strong']}`,
  padding: `${px(layout.s1)} ${px(layout.syncReportPadX)} ${px(layout.syncReportPadBottom)}`,
};

const COLUMN_COUNT: Readonly<Record<PickerName, number>> = { archetype: 3, modifiers: 2 };

function Options({ group, picker, columns }: { readonly group: PickerGroup; readonly picker: PickerView; readonly columns: number }): JSX.Element {
  return (
    <div data-picker-group={group.heading ?? ''} style={{ columnCount: columns, columnGap: px(layout.syncReportColumnGap) }}>
      {group.heading === undefined ? undefined : (
        <div style={{ ...typeStyle('column-header'), color: colors['text-tertiary'], textTransform: 'uppercase', paddingBottom: px(layout.s1) }}>{group.heading}</div>
      )}
      {group.options.map(({ id, text, isVerbatim }) => (
        <label key={id} style={{ display: 'flex', alignItems: 'baseline', gap: px(layout.s2), padding: `${px(layout.s1)} 0`, breakInside: 'avoid', cursor: 'pointer' }}>
          <input
            type="checkbox"
            data-option={id}
            checked={picker.chosen.includes(id)}
            onChange={() => {
              picker.onPick(id);
            }}
            style={{ margin: 0, accentColor: colors.accent, cursor: 'pointer', transform: 'translateY(2px)' }}
          />
          <span style={isVerbatim === true ? { fontFamily: stacks.mono } : undefined}>{text}</span>
        </label>
      ))}
    </div>
  );
}

/** In the page flow under the header bar, as the sync report opens: the page scrolls, not the panel. */
export function PickerPanel({ picker }: { readonly picker: PickerView }): JSX.Element {
  const { groups } = picker;
  const isSplitByType = groups.length > 1;
  return (
    <div data-picker-panel={picker.name} role="group" aria-label={picker.label} style={PANEL}>
      <div style={{ paddingBottom: px(layout.s2) }}>
        <ShowMore
          name="any"
          onToggle={() => {
            picker.onPick();
          }}
        >
          {ANY}
        </ShowMore>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${String(groups.length)}, minmax(0, 1fr))`,
          columnGap: px(layout.syncReportColumnGap),
          alignItems: 'start',
        }}
      >
        {groups.map((group) => (
          <Options key={group.heading ?? ''} group={group} picker={picker} columns={isSplitByType ? 1 : COLUMN_COUNT[picker.name]} />
        ))}
      </div>
    </div>
  );
}
