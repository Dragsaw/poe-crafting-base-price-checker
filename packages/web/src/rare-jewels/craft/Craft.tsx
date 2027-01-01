import { RareJewelTypeSchema, type RareJewelType } from '@poe/contracts';
import { craftBoard, type CraftBoard, type CraftBoardRow, type CraftBoardSection, type RareJewelCounts, type RareJewelInput } from '@poe/core';
import { useMemo, type JSX } from 'react';

import type { StatTexts } from '../../list/combination-text';
import { StatementLine } from '../../shared/StatementLine';
import { COLUMN_HEADER_HEIGHT, colors, layout, px, typeStyle } from '../../theme/tokens';
import { BoundedList } from '../BoundedList';
import { noMatchText } from '../mode-copy';
import { WITHIN_WINDOW } from '../row-cells';
import type { TriplesByType } from '../stash-search/build-queue';
import { CRAFT_INTRODUCTION, CRAFT_LIST_WORDS, craftLabels, EVERY_BUILD, noPricesText, stillPricedText, type CraftList } from './craft-copy';
import { CALCULATING, craftStatement } from './craft-statement';
import { CRAFT_GRID, CraftRow } from './CraftRow';
import { useCraftChances } from './use-craft-chances';

/** Below this width the list scrolls inside its frame. */
const LIST_MIN_WIDTH = 860;

/** The chances stand right, under which the figures end. */
const FIGURE_COLUMNS: ReadonlySet<number> = new Set([0, 3, 4]);

/** What each list prints beside its rows. */
interface ListContext {
  readonly list: CraftList;
  readonly stats: StatTexts;
  readonly league: string;
  /** The Payout Threshold of the chances on screen, which the filter can be ahead of. */
  readonly threshold: number;
}

function Headings({ list, threshold }: Pick<ListContext, 'list' | 'threshold'>): JSX.Element {
  return (
    <div
      data-column-header=""
      style={{
        ...CRAFT_GRID,
        ...typeStyle('column-header'),
        alignItems: 'end',
        minHeight: COLUMN_HEADER_HEIGHT,
        borderBottom: `1px solid ${colors['line-strong']}`,
        color: colors['text-tertiary'],
        textTransform: 'uppercase',
      }}
    >
      {craftLabels(list, threshold).map((label, column) => (
        <div key={column} style={{ textAlign: FIGURE_COLUMNS.has(column) ? 'right' : undefined }}>
          {label}
        </div>
      ))}
    </div>
  );
}

/** A list with its headings, in a frame that takes the focus so that the arrow keys scroll it. */
function CraftRows({ name, label, rows, context }: { readonly name: string; readonly label: string; readonly rows: readonly CraftBoardRow[]; readonly context: ListContext }): JSX.Element {
  const { list, threshold, stats, league } = context;
  return (
    <div data-craft-list={name} role="region" aria-label={label} tabIndex={0} style={{ overflowX: 'auto' }}>
      <div style={{ minWidth: px(LIST_MIN_WIDTH) }}>
        <Headings list={list} threshold={threshold} />
        <BoundedList key={list} name={`craft-${name}`} rows={rows}>
          {(row, index, isLast) => <CraftRow key={row.rowKey} row={row} index={index} isLast={isLast} list={list} stats={stats} league={league} />}
        </BoundedList>
      </div>
    </div>
  );
}

/** States 73 and 74. */
function Section({ section, context }: { readonly section: CraftBoardSection; readonly context: ListContext }): JSX.Element {
  const { jewelType, priced } = section;
  const rows = section[context.list];
  return (
    <section data-craft-section={jewelType} style={{ paddingTop: px(layout.s5) }}>
      <h2 style={{ ...typeStyle('row-name'), fontWeight: 600, margin: 0, color: colors.text }}>{jewelType}</h2>
      <StatementLine kind={priced === 0 ? 'type-without-price' : 'type-still-priced'}>{priced === 0 ? noPricesText(jewelType) : stillPricedText(section)}</StatementLine>
      {priced === 0 || rows.length === 0 ? undefined : <CraftRows name={jewelType} label={jewelType} rows={rows} context={context} />}
    </section>
  );
}

/** Whether the type has the chosen builds and modifiers at all. If not, its missing prices can change nothing here. */
function canHold({ tracked, filter: { archetypeTags, statIds } }: RareJewelInput, jewelType: RareJewelType): boolean {
  const entries = tracked.entries.filter((entry) => entry.status === 'active' && entry.jewelType === jewelType);
  const isOfBuild = archetypeTags.length === 0 || entries.some((entry) => entry.archetypeTags.some((tag) => archetypeTags.includes(tag)));
  return isOfBuild && statIds.every((statId) => entries.some((entry) => entry.statIds.includes(statId)));
}

interface BoardProperties {
  readonly board: CraftBoard;
  readonly input: RareJewelInput;
  readonly context: ListContext;
  readonly hasPrice: boolean;
}

function Board({ board, input, context, hasPrice }: BoardProperties): JSX.Element {
  const { list, threshold } = context;
  const { ranked } = board;
  const unfinished = board.unfinished.filter(({ jewelType }) => canHold(input, jewelType));
  const isEmpty = [ranked, ...unfinished].every((rows) => rows[list].length === 0);
  // Without a price of any shown type, the sections explain the empty page and the filters do not.
  const isNoMatch = isEmpty && (hasPrice || unfinished.length === 0);
  return (
    <>
      {isNoMatch ? <StatementLine kind="no-match">{noMatchText(threshold)}</StatementLine> : undefined}
      {ranked[list].length === 0 ? undefined : <CraftRows name="ranked" label={CRAFT_LIST_WORDS[list]} rows={ranked[list]} context={context} />}
      {unfinished.map((section) => (
        <Section key={section.jewelType} section={section} context={context} />
      ))}
    </>
  );
}

function hasPriceOfChosenType(triples: TriplesByType, input: RareJewelInput): boolean {
  const { jewelType } = input.filter;
  const shown = jewelType === undefined ? RareJewelTypeSchema.options : [jewelType];
  return shown.some((type) => canHold(input, type) && triples[type].some(({ priceDivine }) => priceDivine !== undefined));
}

export interface CraftProperties {
  readonly input: RareJewelInput;
  readonly counts: RareJewelCounts;
  readonly triples: TriplesByType;
  readonly list: CraftList;
  readonly stats: StatTexts;
}

/** The Craft tab: which magic jewels to buy (AD-54). `core` computes, filters and orders. */
export function Craft({ input, counts, triples, list, stats }: CraftProperties): JSX.Element {
  const { filter, activeLeague: league } = input;
  const { isUnavailable, chances } = useCraftChances(triples, filter.threshold);
  const board = useMemo(() => (chances === undefined ? undefined : craftBoard(input, chances)), [input, chances]);
  const statement = craftStatement({ counts, league, chosenCount: filter.statIds.length, list, isUnavailable, board });
  if (statement !== undefined) {
    return (
      <div data-craft="" style={{ maxWidth: WITHIN_WINDOW }}>
        <StatementLine kind={statement.kind}>{statement.text}</StatementLine>
      </div>
    );
  }
  const threshold = chances?.[0]?.threshold ?? filter.threshold;
  return (
    <div data-craft="" style={{ maxWidth: WITHIN_WINDOW }}>
      <StatementLine kind="craft-introduction">{CRAFT_INTRODUCTION}</StatementLine>
      {filter.archetypeTags.length === 0 ? undefined : <StatementLine kind="every-build">{EVERY_BUILD}</StatementLine>}
      {board === undefined ? (
        <StatementLine kind={CALCULATING.kind}>{CALCULATING.text}</StatementLine>
      ) : (
        <Board board={board} input={input} context={{ list, stats, league, threshold }} hasPrice={hasPriceOfChosenType(triples, input)} />
      )}
    </div>
  );
}
