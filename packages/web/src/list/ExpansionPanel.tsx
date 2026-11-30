import { useState, type JSX, type ReactNode } from 'react';

import { EstimateMark } from '../marks/marks';
import { TOP_LINES } from '../shared/product';
import { ShowMore } from '../shared/ShowMore';
import { colors, spacing, typeStyle } from '../theme/tokens';
import { combinationString } from './combination-text';
import {
  hasEstimate,
  type ClassDisplayRow,
  type CraftedCombination,
  type DisplayRow,
  type NotCountedCombination,
  type PrunedCombination,
} from './display-rows';
import { ExpansionLine, NotCountedLine, PrunedLine, type LineView } from './expansion/ExpansionLine';
import { ESTIMATED_ODDS_CONTEXT, FEWER_LINES_COPY, JEWEL_CONTEXT, moreLinesCopy, notCountedCopy, ODDS_CUE, prunedCopy } from './format';
import { NAME_COLORS } from './RankedRow';
import { tradeSearchHref } from './trade-link';
import { JOINER } from '../shared/text';

/** A Raw Base expands to one line with no Combination text: the context line names it. */
function rawLine(row: DisplayRow, activeLeague: string): LineView {
  return {
    key: row.key,
    text: [],
    isPinned: row.status === 'pinned',
    price: row.price,
    trust: row.trust,
    isBelowThreshold: false,
    odds: undefined,
    tradeHref: tradeSearchHref({ ...row.entry, status: row.status }, activeLeague),
    tradeLabel: `Open the trade search for ${row.label}`,
  };
}

function craftedLine(combination: CraftedCombination, className: string, activeLeague: string): LineView {
  return {
    key: combination.key,
    text: combination.text,
    isPinned: combination.status === 'pinned',
    price: combination.price,
    trust: combination.trust,
    isBelowThreshold: combination.isBelowThreshold,
    odds: combination.odds,
    tradeHref: tradeSearchHref({ ...combination.entry, status: combination.status }, activeLeague),
    tradeLabel: `Open the trade search for ${combinationString(combination.text)} on ${className}`,
  };
}

/**
 * The name in the row's rarity colour, then the ≈ sentence when the row carries ≈ or prints estimated odds (state 12),
 * then the jewel clause on a jewel row with a figure (memlog 294), then, on a line of its own, the odds cue when a line prints odds.
 */
function ContextLine({ row, hasOdds }: { readonly row: DisplayRow | ClassDisplayRow; readonly hasOdds: boolean }): JSX.Element {
  const isEstimated = hasEstimate(row) || (row.unit === 'class' && row.provenance === 'uniform-prior' && hasOdds);
  const isJewelFigure = row.unit === 'class' && row.isJewel && row.ev.kind === 'figure';
  return (
    <div data-context-line="" style={{ ...typeStyle('note'), padding: '4px 0 8px', color: colors['text-tertiary'] }}>
      <span data-context-name="" style={{ color: NAME_COLORS[row.unit] }}>
        {row.label}
      </span>
      {isEstimated ? (
        <span data-context-estimate="">
          {JOINER}
          <span style={{ display: 'inline-flex', verticalAlign: '-0.125em' }}>
            <EstimateMark />
          </span>{' '}
          {ESTIMATED_ODDS_CONTEXT}
        </span>
      ) : undefined}
      {isJewelFigure ? (
        <span data-context-jewel="">
          {JOINER}
          {JEWEL_CONTEXT}
        </span>
      ) : undefined}
      {hasOdds ? (
        <span data-context-odds="" style={{ display: 'block' }}>
          {ODDS_CUE}
        </span>
      ) : undefined}
    </div>
  );
}

/** Lines behind one show-more, printed above it once open (Interactions 3 and 3a). None: no affordance. */
function RevealedLines({
  name,
  count,
  copy,
  children,
}: {
  readonly name: string;
  readonly count: number;
  readonly copy: (count: number, isOpen: boolean) => string;
  readonly children: ReactNode;
}): JSX.Element | undefined {
  const [isShown, setShown] = useState(false);
  if (count === 0) {
    return undefined;
  }
  return (
    <>
      {isShown ? children : undefined}
      <ShowMore
        name={name}
        isOpen={isShown}
        onToggle={() => {
          setShown((current) => !current);
        }}
      >
        {copy(count, isShown)}
      </ShowMore>
    </>
  );
}

// `{components.expansion-panel}`: flush under its open row, the row's bar continued down its edge.
// Its three toggles are local state, so they reset when the row closes and unmounts the panel.
function ExpansionPanel({
  row,
  lines,
  pruned,
  notCounted,
  last,
}: {
  readonly row: DisplayRow | ClassDisplayRow;
  readonly lines: readonly LineView[];
  readonly pruned: readonly PrunedCombination[];
  readonly notCounted: readonly NotCountedCombination[];
  readonly last: boolean;
}): JSX.Element {
  const [isGrown, setGrown] = useState(false);
  const hidden = lines.length - TOP_LINES;
  const visible = isGrown ? lines : lines.slice(0, TOP_LINES);
  return (
    <div
      data-expansion-panel=""
      style={{
        padding: `6px 0 14px ${spacing['expansion-indent']}`,
        background: colors.surface,
        borderBottom: last ? undefined : `1px solid ${colors.line}`,
        boxShadow: `inset ${spacing['open-row-bar']} 0 0 ${colors.accent}`,
        cursor: 'default',
      }}
    >
      <ContextLine row={row} hasOdds={lines.some((line) => line.odds !== undefined)} />
      {visible.map((line) => (
        <ExpansionLine key={line.key} line={line} />
      ))}
      {hidden > 0 ? (
        <ShowMore
          name="lines"
          isOpen={isGrown}
          onToggle={() => {
            setGrown((current) => !current);
          }}
        >
          {isGrown ? FEWER_LINES_COPY : moreLinesCopy(hidden)}
        </ShowMore>
      ) : undefined}
      <RevealedLines name="pruned" count={pruned.length} copy={prunedCopy}>
        {pruned.map((line) => (
          <PrunedLine key={line.key} text={line.text} reason={line.reason} />
        ))}
      </RevealedLines>
      <RevealedLines name="not-counted" count={notCounted.length} copy={notCountedCopy}>
        {notCounted.map((line) => (
          <NotCountedLine key={line.key} line={line} />
        ))}
      </RevealedLines>
    </div>
  );
}

/** The panel under an open Raw Base row: its context line and its one line. */
export function RawExpansionPanel({
  row,
  activeLeague,
  last = false,
}: {
  readonly row: DisplayRow;
  readonly activeLeague: string;
  /** Under the list's last row, or the row above show-more: no rule (DESIGN.md *Density*). */
  readonly last?: boolean;
}): JSX.Element {
  return <ExpansionPanel row={row} lines={[rawLine(row, activeLeague)]} pruned={[]} notCounted={[]} last={last} />;
}

/** The panel under an open crafted row: one line per entry in `core`'s order, then the pruned. */
export function ClassExpansionPanel({
  row,
  activeLeague,
  last = false,
}: {
  readonly row: ClassDisplayRow;
  readonly activeLeague: string;
  /** Under the list's last row, or the row above show-more: no rule (DESIGN.md *Density*). */
  readonly last?: boolean;
}): JSX.Element {
  return (
    <ExpansionPanel
      row={row}
      lines={row.combinations.map((combination) => craftedLine(combination, row.label, activeLeague))}
      pruned={row.pruned}
      notCounted={row.notCounted}
      last={last}
    />
  );
}
