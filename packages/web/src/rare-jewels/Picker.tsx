import { useState, type CSSProperties, type JSX, type ReactNode } from 'react';

import { OpenSignMark } from '../marks/marks';
import { ShowMore } from '../shared/ShowMore';
import { JOINER } from '../shared/text';
import { colors, headerControls, layout, px, rounded, stacks, typeStyle } from '../theme/tokens';
import { CutText } from './CutText';
import { ANY, CLEAR_CHOICES, FIND, NO_MODIFIER_FOUND } from './mode-copy';
import { searched, type PickerGroup } from './mode-filters';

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
  readonly hasSearch?: boolean;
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
      <span style={{ whiteSpace: 'nowrap' }}>{picker.chosen.length === 0 ? picker.label : `${picker.label} (${String(picker.chosen.length)})`}</span>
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

const SEARCH_WIDTH = 280;

/** The height of the search field's row, kept without a field too, so the first choice moves no option. */
const HEAD_HEIGHT = 32;

const COLUMN_COUNT: Readonly<Record<PickerName, number>> = { archetype: 3, modifiers: 2 };

/** One native checkbox with its label. */
export function CheckOption({ id, isChecked, onToggle, children }: { readonly id: string; readonly isChecked: boolean; readonly onToggle: () => void; readonly children: ReactNode }): JSX.Element {
  return (
    <label style={{ display: 'flex', alignItems: 'baseline', gap: px(layout.s2), padding: `${px(layout.s1)} 0`, breakInside: 'avoid', cursor: 'pointer' }}>
      <input
        type="checkbox"
        data-option={id}
        checked={isChecked}
        onChange={onToggle}
        style={{ margin: 0, accentColor: colors.accent, cursor: 'pointer', transform: 'translateY(2px)' }}
      />
      {children}
    </label>
  );
}

function Options({ group, picker, columns }: { readonly group: PickerGroup; readonly picker: PickerView; readonly columns: number }): JSX.Element {
  return (
    <div data-picker-group={group.heading ?? ''} style={{ columnCount: columns, columnGap: px(layout.syncReportColumnGap) }}>
      {group.heading === undefined ? undefined : (
        <div style={{ ...typeStyle('column-header'), color: colors['text-tertiary'], textTransform: 'uppercase', paddingBottom: px(layout.s1) }}>{group.heading}</div>
      )}
      {group.options.map(({ id, text, isVerbatim }) => (
        <CheckOption
          key={id}
          id={id}
          isChecked={picker.chosen.includes(id)}
          onToggle={() => {
            picker.onPick(id);
          }}
        >
          <span style={isVerbatim === true ? { fontFamily: stacks.mono } : undefined}>{text}</span>
        </CheckOption>
      ))}
    </div>
  );
}

/** The look of the threshold's typed figure. */
function SearchField({ query, onQuery }: { readonly query: string; readonly onQuery: (query: string) => void }): JSX.Element {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: px(headerControls.labelGap), paddingTop: px(layout.s2), color: colors['text-secondary'] }}>
      {FIND}
      <input
        type="text"
        data-picker-search=""
        className="fg-threshold-figure"
        value={query}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => {
          onQuery(event.currentTarget.value);
        }}
        style={{
          ...typeStyle('line-text'),
          boxSizing: 'border-box',
          width: px(SEARCH_WIDTH),
          margin: 0,
          padding: `${px(headerControls.figurePadY)} ${px(headerControls.figurePadX)}`,
          borderRadius: rounded.control,
          background: colors['surface-raised'],
          color: colors.text,
          caretColor: colors.text,
          outline: 'none',
          textAlign: 'left',
        }}
      />
    </label>
  );
}

/** In the page flow under the header bar, as the sync report opens: the page scrolls, not the panel. */
export function PickerPanel({ picker }: { readonly picker: PickerView }): JSX.Element {
  // A search hides options and changes no choice; it starts over with each opening.
  const [query, setQuery] = useState('');
  const groups = searched(picker.groups, query);
  const isSplitByType = groups.length > 1;
  return (
    <div data-picker-panel={picker.name} role="group" aria-label={picker.label} style={PANEL}>
      <div style={{ display: 'flex', alignItems: 'center', gap: px(layout.s4), minHeight: px(HEAD_HEIGHT), paddingBottom: px(layout.s2) }}>
        {picker.hasSearch === true ? <SearchField query={query} onQuery={setQuery} /> : undefined}
        {picker.chosen.length === 0 ? undefined : (
          <ShowMore
            name="clear"
            onToggle={() => {
              picker.onPick();
            }}
          >
            {CLEAR_CHOICES}
          </ShowMore>
        )}
      </div>
      {query !== '' && groups.every(({ options }) => options.length === 0) ? <div data-picker-empty="" style={{ color: colors['text-secondary'] }}>{NO_MODIFIER_FOUND}</div> : undefined}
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
