import './stash-search.css';

import { useState, type CSSProperties, type JSX, type ReactNode } from 'react';

import { GreaterEqualMark } from '../../marks/marks';
import { COPIED_LABEL } from '../../shared/copied';
import { colors, headerControls, layout, px, rounded, spacing, stacks, typeStyle } from '../../theme/tokens';
import type { TriplesByType } from './build-queue';
import {
  COPY_REFUSED,
  copyLabel,
  COVERAGE_HINT,
  limitFigure,
  NAMES_CREDIT,
  PREPARING_WORD,
  SEARCH_WORDS,
  SEARCHES_UNAVAILABLE,
  STRIP_HINT,
  STRIP_TITLE,
} from './stash-search-copy';
import { canOffer, reasonLines, stripRows, type StripEntry, type StripRow } from './strip-entries';
import { useCopied } from './use-copied';
import { useStashSearches, type StashSearchBoard } from './use-stash-searches';

/** Fixed widths, so that both rows line up and no button changes its width when it reads `Copied`. */
const WIDTHS = { name: 52, limit: 80, button: 76 } as const;

const GAP = px(layout.s2);

const STRIP: CSSProperties = {
  ...typeStyle('label'),
  color: colors['text-secondary'],
  display: 'flex',
  flexDirection: 'column',
  gap: GAP,
  paddingTop: px(layout.s3),
  // The frame never gets narrower than `content-min`. This keeps the strip inside a window that does.
  maxWidth: `calc(100vw - 2 * ${spacing.gutter})`,
};

const WRAPPING: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: GAP };

function Line({ part, isHidden = false, children }: { readonly part: string; readonly isHidden?: boolean; readonly children: ReactNode }): JSX.Element {
  return (
    <p data-stash-line={part} aria-hidden={isHidden ? true : undefined} style={{ margin: 0, visibility: isHidden ? 'hidden' : undefined }}>
      {children}
    </p>
  );
}

interface ButtonActions {
  readonly onCopy: (entry: StripEntry) => void;
  readonly onPoint: (key: string | undefined) => void;
  readonly onFocus: (key: string | undefined) => void;
}

function CopyButton({ entry, isCopied, actions }: { readonly entry: StripEntry; readonly isCopied: boolean; readonly actions: ButtonActions }): JSX.Element {
  const { key, jewelType, name, offer } = entry;
  return (
    // A button that goes off under the pointer fires no leave event, so the span listens.
    <span
      onPointerEnter={() => {
        actions.onPoint(key);
      }}
      onPointerLeave={() => {
        actions.onPoint(undefined);
      }}
    >
      <button
        type="button"
        data-stash-button={key}
        className="fg-filter-button fg-stash-button"
        disabled={offer === undefined}
        aria-label={isCopied ? undefined : copyLabel(jewelType, name)}
        onClick={() => {
          actions.onCopy(entry);
        }}
        onFocus={() => {
          actions.onFocus(key);
        }}
        onBlur={() => {
          actions.onFocus(undefined);
        }}
        style={{
          ...typeStyle('label'),
          width: px(WIDTHS.button),
          boxSizing: 'border-box',
          padding: `${px(headerControls.syncPadY)} 0`,
          borderRadius: rounded.control,
          textAlign: 'center',
        }}
      >
        {isCopied ? COPIED_LABEL : jewelType}
      </button>
    </span>
  );
}

function SearchRow({ row, copiedKey, actions }: { readonly row: StripRow; readonly copiedKey: string | undefined; readonly actions: ButtonActions }): JSX.Element {
  return (
    <div data-stash-row={row.name} style={WRAPPING}>
      <span style={{ width: px(WIDTHS.name), color: colors.text }}>{SEARCH_WORDS[row.name]}</span>
      <span data-stash-limit="" style={{ width: px(WIDTHS.limit), display: 'inline-flex', alignItems: 'center', gap: '0.25em', whiteSpace: 'nowrap' }}>
        <GreaterEqualMark />
        {limitFigure(row.limit)}
      </span>
      <span style={{ display: 'inline-flex', gap: GAP }}>
        {row.entries.map((entry) => (
          <CopyButton key={entry.key} entry={entry} isCopied={entry.key === copiedKey} actions={actions} />
        ))}
      </span>
      {row.entries.some(({ search }) => search.state === 'preparing') ? <span data-stash-preparing="">{PREPARING_WORD}</span> : undefined}
    </div>
  );
}

function selectAll(field: HTMLTextAreaElement | null): void {
  field?.focus();
  field?.select();
}

/** The caller gives each refused copy a key of its own, so that each one is selected. */
function RefusedCopy({ text }: { readonly text: string }): JSX.Element {
  return (
    <label data-stash-refused="" style={{ display: 'flex', flexDirection: 'column', gap: px(layout.s1), color: colors.text }}>
      {COPY_REFUSED}
      <textarea
        ref={selectAll}
        readOnly
        rows={3}
        spellCheck={false}
        value={text}
        style={{
          ...typeStyle('line-text'),
          fontFamily: stacks.mono,
          boxSizing: 'border-box',
          width: '100%',
          margin: 0,
          padding: `${px(headerControls.figurePadY)} ${px(headerControls.figurePadX)}`,
          border: `${px(layout.hairline)} solid ${colors['line-strong']}`,
          borderRadius: rounded.control,
          background: colors.surface,
          color: colors.text,
          resize: 'none',
        }}
      />
    </label>
  );
}

/**
 * Every line stands in one grid cell and one of them is visible, so a hover never changes the height of the page.
 * A `Good` line of the threshold before stays there unseen until the new one comes, for the same reason.
 */
function CoverageLine({ entries, activeKey }: { readonly entries: readonly StripEntry[]; readonly activeKey: string | undefined }): JSX.Element {
  const lines = [
    { key: undefined, text: COVERAGE_HINT },
    ...entries.flatMap(({ key, offer, pastCoverage }) => {
      const text = offer?.coverage ?? pastCoverage;
      return text === undefined ? [] : { key, text };
    }),
  ];
  return (
    <div data-stash-coverage="" style={{ ...typeStyle('note'), display: 'grid', minHeight: '2.8em' }}>
      {lines.map(({ key, text }) => (
        <span
          key={key ?? 'hint'}
          data-active={key === activeKey ? '' : undefined}
          aria-hidden={key === activeKey ? undefined : true}
          style={{ gridArea: '1 / 1', visibility: key === activeKey ? 'visible' : 'hidden' }}
        >
          {text}
        </span>
      ))}
    </div>
  );
}

function ReadyStrip({ byType, threshold }: { readonly byType: StashSearchBoard['byType']; readonly threshold: number }): JSX.Element {
  const [pointed, setPointed] = useState<string>();
  const [focused, setFocused] = useState<string>();
  /** The button of the last click, until the pointer or the focus moves to another one. */
  const [held, setHeld] = useState<string>();
  const rows = stripRows(byType, threshold);
  const entries = rows.flatMap((row) => row.entries);
  const offerOf = (key: string | undefined): StripEntry['offer'] => entries.find((entry) => entry.key === key)?.offer;
  const { copy, lastKey, copiedKey, failed } = useCopied((key) => offerOf(key)?.text);
  const onCopy = ({ key, offer }: StripEntry): void => {
    if (offer === undefined) {
      return;
    }
    setHeld(key);
    void copy(key, offer.text);
  };
  const moveTo = (key: string | undefined): void => {
    setHeld((current) => (key === undefined || key === current ? current : undefined));
  };
  const onPoint = (key: string | undefined): void => {
    setPointed(key);
    moveTo(key);
  };
  const onFocus = (key: string | undefined): void => {
    setFocused(key);
    moveTo(key);
  };
  // `lastKey` is not set when the page no longer offers the copied text, so the line never describes another one.
  const subjects = [held === lastKey ? held : undefined, pointed, focused, lastKey];
  return (
    <section data-stash-strip="" aria-label={STRIP_TITLE} style={STRIP}>
      <div style={{ ...WRAPPING, columnGap: px(layout.s3) }}>
        <span style={{ color: colors.text, fontWeight: 600 }}>{STRIP_TITLE}</span>
        <span data-stash-hint="">{STRIP_HINT}</span>
      </div>
      {rows.map((row) => (
        <SearchRow key={row.name} row={row} copiedKey={copiedKey} actions={{ onCopy, onPoint, onFocus }} />
      ))}
      {failed === undefined ? undefined : <RefusedCopy key={failed.attempt} text={failed.text} />}
      {reasonLines(rows).map(({ text, isPast }) => (
        <Line key={text} part={isPast ? 'past-reason' : 'reason'} isHidden={isPast}>
          {text}
        </Line>
      ))}
      {canOffer(rows) ? <CoverageLine entries={entries} activeKey={subjects.find((key) => offerOf(key) !== undefined)} /> : undefined}
      <Line part="credit">{NAMES_CREDIT}</Line>
    </section>
  );
}

/** Six buttons that copy a finished stash search (AD-53). No filter of the page but the Payout Threshold reaches it (OQ-57). */
export function StashSearchStrip({ triples, threshold }: { readonly triples: TriplesByType; readonly threshold: number }): JSX.Element {
  const { isUnavailable, byType } = useStashSearches(triples, threshold);
  return isUnavailable ? (
    <div style={STRIP}>
      <Line part="unavailable">{SEARCHES_UNAVAILABLE}</Line>
    </div>
  ) : (
    <ReadyStrip byType={byType} threshold={threshold} />
  );
}
