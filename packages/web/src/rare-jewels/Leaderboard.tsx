import type { RareJewelLeaderboard, RareJewelRow, RareJewelUnpriced } from '@poe/core';
import { useState, type JSX } from 'react';

import type { StatTexts } from '../list/combination-text';
import { TradeLinkCell } from '../list/expansion/ExpansionLine';
import { MarkSlot } from '../list/row/MarkSlot';
import { lineTrustParts } from '../list/row/trust-words';
import { TrustWords } from '../list/row/TrustWords';
import { tradeSearchHref } from '../list/trade-link';
import { VerdictMark } from '../marks/marks';
import { formatDivine } from '../shared/money';
import { ShowMore } from '../shared/ShowMore';
import { JOINER } from '../shared/text';
import { COLUMN_HEADER_HEIGHT, colors, layout, px, spacing, typeStyle } from '../theme/tokens';
import { BoundedList } from './BoundedList';
import { CutText } from './CutText';
import { LEADERBOARD_LABELS, withoutPriceCopy } from './mode-copy';
import { modifierNames, ModifiersCell, RankCell, rowStyle, SplitCell, TABULAR, TypeCell } from './row-cells';

const PRICED_COLUMNS = `${spacing['col-rank']} 72px minmax(0, 1fr) 66px 150px ${spacing['col-ev']} 24px`;
const UNPRICED_COLUMNS = `72px minmax(0, 1fr) 66px ${spacing['expansion-trust-cell']} 24px`;

/** What each row reads beside its triple. */
export interface RowContext {
  readonly stats: StatTexts;
  /** Archetype id to its name. */
  readonly archetypeNames: ReadonlyMap<string, string>;
  readonly activeLeague: string;
}

/** The link rule of AD-51, for a triple with or without a price. */
function TripleLink({ row, context }: { readonly row: RareJewelUnpriced; readonly context: RowContext }): JSX.Element {
  const { entry } = row;
  return (
    <TradeLinkCell
      href={tradeSearchHref({ ...row, status: entry.status }, context.activeLeague)}
      label={`Open the trade search for ${modifierNames(entry.statIds, context.stats)} on ${entry.jewelType}`}
    />
  );
}

function PriceCell({ row }: { readonly row: RareJewelRow }): JSX.Element {
  return (
    <div data-cell="price" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
      <span data-price="" style={{ ...typeStyle('row-figure'), ...TABULAR, color: colors.text }}>
        {formatDivine(row.observation.priceDivine)}
      </span>
      <MarkSlot trust={row.trust} />
    </div>
  );
}

function PricedRow({ row, index, isLast, context }: { readonly row: RareJewelRow; readonly index: number; readonly isLast: boolean; readonly context: RowContext }): JSX.Element {
  const { entry } = row;
  const archetypes = entry.archetypeTags.map((tag) => context.archetypeNames.get(tag) ?? tag).join(JOINER);
  return (
    <div data-triple-row={row.entryKey} style={rowStyle(PRICED_COLUMNS, isLast)}>
      <RankCell index={index} />
      <TypeCell jewelType={entry.jewelType} />
      <ModifiersCell statIds={entry.statIds} stats={context.stats} />
      <SplitCell split={entry.split} />
      <div data-cell="archetypes" style={{ minWidth: 0 }}>
        <CutText name="archetypes" lines={2} fullText={archetypes} style={{ ...typeStyle('chase'), color: colors['text-secondary'] }}>
          {archetypes}
        </CutText>
      </div>
      <PriceCell row={row} />
      <TripleLink row={row} context={context} />
    </div>
  );
}

function ColumnLabels(): JSX.Element {
  return (
    <div
      data-column-header=""
      style={{
        ...rowStyle(PRICED_COLUMNS, false),
        ...typeStyle('column-header'),
        height: COLUMN_HEADER_HEIGHT,
        borderBottom: `1px solid ${colors['line-strong']}`,
        color: colors['text-secondary'],
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
      }}
    >
      {Object.entries(LEADERBOARD_LABELS).map(([column, label]) => (
        <div
          key={column}
          style={{
            display: 'flex',
            justifyContent: column === 'rank' || column === 'price' ? 'flex-end' : undefined,
            paddingRight: column === 'price' ? spacing['mark-slot'] : undefined,
          }}
        >
          {label}
        </div>
      ))}
    </div>
  );
}

function UnpricedRow({ row, isLast, context }: { readonly row: RareJewelUnpriced; readonly isLast: boolean; readonly context: RowContext }): JSX.Element {
  const { entry } = row;
  const parts = lineTrustParts(row.trust);
  return (
    <div data-unpriced-row={row.entryKey} style={rowStyle(UNPRICED_COLUMNS, isLast)}>
      <TypeCell jewelType={entry.jewelType} />
      <ModifiersCell statIds={entry.statIds} stats={context.stats} />
      <SplitCell split={entry.split} />
      <div data-cell="trust" style={{ ...typeStyle('trust'), color: colors['text-secondary'] }}>
        {parts === undefined ? undefined : (
          <>
            <span data-line-mark={parts.verdict} style={{ display: 'inline-flex', verticalAlign: '-0.125em', marginRight: '6px' }}>
              <VerdictMark verdict={parts.verdict} />
            </span>
            <TrustWords parts={parts} isTagged />
          </>
        )}
      </div>
      <TripleLink row={row} context={context} />
    </div>
  );
}

/** The triples without a price, closed at first, in the order of `core`. */
function NoPriceGroup({ rows, context }: { readonly rows: readonly RareJewelUnpriced[]; readonly context: RowContext }): JSX.Element {
  const [isOpen, setOpen] = useState(false);
  return (
    <div data-no-price-group="" style={{ paddingTop: px(layout.s2) }}>
      <ShowMore
        name="without-price"
        isOpen={isOpen}
        onToggle={() => {
          setOpen(!isOpen);
        }}
      >
        {withoutPriceCopy(rows.length, isOpen)}
      </ShowMore>
      {isOpen ? (
        <BoundedList name="without-price" rows={rows}>
          {(row, _index, isLast) => <UnpricedRow key={row.entryKey} row={row} isLast={isLast} context={context} />}
        </BoundedList>
      ) : undefined}
    </div>
  );
}

/** The 3-Mod Leaderboard (AD-49): `core` orders and filters, and this view prints. */
export function Leaderboard({ board, context }: { readonly board: RareJewelLeaderboard; readonly context: RowContext }): JSX.Element {
  const unpriced = [...board.noListings, ...board.notYetSynced, ...board.unresolvable];
  return (
    <>
      {board.rows.length === 0 ? undefined : (
        <>
          <ColumnLabels />
          <BoundedList name="leaderboard" rows={board.rows}>
            {(row, index, isLast) => <PricedRow key={row.entryKey} row={row} index={index} isLast={isLast} context={context} />}
          </BoundedList>
        </>
      )}
      {unpriced.length === 0 ? undefined : <NoPriceGroup rows={unpriced} context={context} />}
    </>
  );
}
