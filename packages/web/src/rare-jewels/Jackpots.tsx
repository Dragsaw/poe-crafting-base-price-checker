import type { RareJewelJackpot, RareJewelJackpotConstituent, RareJewelJackpotLift } from '@poe/core';
import { Fragment, type JSX } from 'react';

import { PriceCell, TrustCell } from '../list/expansion/ExpansionLine';
import { VERDICT_WORDS, type TrustParts } from '../list/row/trust-words';
import { StatementLine } from '../shared/StatementLine';
import { JOINER } from '../shared/text';
import { colors, expansionLineWidths, layout, px, spacing, typeStyle } from '../theme/tokens';
import { BoundedList } from './BoundedList';
import { chosenModifiersText, coherenceText, inferredText, JACKPOT_STATEMENT, liftText, NO_LIFT, roughPricesReason, SCARCE_WARNING, scoreText } from './mode-copy';
import { FIGURE, MarkedFigure, openingRowStyle, OpenPanel, PanelLine, useOpenRows } from './opening-row';
import { ModifiersCell, RankCell, TripleLink, TYPE_COLUMN, TypeCell, type RowContext } from './row-cells';

type Context = Pick<RowContext, 'stats' | 'activeLeague'>;

/** The last column holds the scarce warning in two lines while scarce rows show, on every row so the figures align. */
const columnsOf = (isScarceShown: boolean): string => `${spacing['col-rank']} ${TYPE_COLUMN} minmax(0, 1fr) 134px 104px ${isScarceShown ? '236px' : '80px'}`;

const LINE_COLUMNS = `minmax(0, 1fr) ${expansionLineWidths.price} ${spacing['expansion-trust-cell']} ${expansionLineWidths.link}`;

/** A lower lift takes the warning words (PA-7). */
const LOW_LIFT = 0.5;

const CHOSEN_MODIFIERS_FROM = 3;

/** The worst mark of the priced triples (PA-10). `core` gives a priced triple no verdict but current and rough. */
function worstMark({ constituents, coverage }: RareJewelJackpot): TrustParts | undefined {
  const rough = constituents.filter(({ price, trust }) => price.state === 'priced' && trust.verdict !== 'current').length;
  return rough === 0 ? undefined : { verdict: 'rough', word: VERDICT_WORDS.rough, reason: roughPricesReason(rough, coverage) };
}

function InferredCell({ coverage }: Pick<RareJewelJackpot, 'coverage'>): JSX.Element {
  const inferred = inferredText(coverage);
  return (
    <div data-cell="inferred" style={{ ...typeStyle('label'), color: colors['text-secondary'] }}>
      {coverage === 4 ? inferred : `${inferred}${JOINER}${SCARCE_WARNING}`}
    </div>
  );
}

interface JackpotRowProperties {
  readonly jackpot: RareJewelJackpot;
  readonly index: number;
  readonly isLast: boolean;
  readonly columns: string;
  readonly context: Context;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
}

function JackpotRow({ jackpot, index, isLast, columns, context, isOpen, onToggle }: JackpotRowProperties): JSX.Element {
  return (
    <div data-jackpot-row={jackpot.jackpotKey} data-open={isOpen ? '' : undefined} className="fg-row" onClick={onToggle} style={openingRowStyle(columns, isLast, isOpen)}>
      <RankCell index={index} />
      <TypeCell jewelType={jackpot.jewelType} index={index} />
      <ModifiersCell statIds={[...jackpot.prefixStatIds, ...jackpot.suffixStatIds]} stats={context.stats} />
      <MarkedFigure name="score" color={colors.text} parts={worstMark(jackpot)}>
        {scoreText(jackpot.jackpotScoreDivine)}
      </MarkedFigure>
      <div data-cell="coherence" style={{ ...FIGURE, color: colors['text-secondary'] }}>
        {coherenceText(jackpot.coherenceRatio)}
      </div>
      <InferredCell coverage={jackpot.coverage} />
    </div>
  );
}

function TripleLine({ triple, context }: { readonly triple: RareJewelJackpotConstituent; readonly context: Context }): JSX.Element {
  const { entry, price, trust } = triple;
  return (
    <PanelLine name="constituent-line" columns={LINE_COLUMNS} statIds={entry.statIds} stats={context.stats}>
      <PriceCell price={price.state === 'priced' ? price.observation.priceDivine : undefined} isDimmed={false} />
      <TrustCell trust={trust} isBelowThreshold={false} />
      <TripleLink row={triple} context={context} />
    </PanelLine>
  );
}

function LiftLine({ statId, lift, context }: RareJewelJackpotLift & { readonly context: Context }): JSX.Element {
  // On the exact lift: 0.4975 prints as 0.50 and still takes the warning.
  const isLow = lift < LOW_LIFT;
  return (
    <PanelLine name="lift-line" columns={LINE_COLUMNS} statIds={[statId]} stats={context.stats}>
      <div data-cell="lift" style={{ ...FIGURE, gridColumn: '2 / -1', color: isLow ? colors['trust-rough'] : colors.text }}>
        {liftText(lift, isLow)}
      </div>
    </PanelLine>
  );
}

/** The four triples, then the lift beside the name of its own modifier. */
function OpenJackpot({ jackpot, context, isLast }: { readonly jackpot: RareJewelJackpot; readonly context: Context; readonly isLast: boolean }): JSX.Element {
  const { constituents, lift } = jackpot;
  return (
    <OpenPanel name="open-jackpot" isLast={isLast}>
      {constituents.map((triple) => (
        <TripleLine key={triple.entryKey} triple={triple} context={context} />
      ))}
      <div style={{ paddingTop: px(layout.s2) }}>
        {lift === undefined ? (
          <div data-no-lift="" style={{ ...FIGURE, color: colors['text-secondary'] }}>
            {NO_LIFT}
          </div>
        ) : (
          lift.map((entry) => <LiftLine key={entry.statId} {...entry} context={context} />)
        )}
      </div>
    </OpenPanel>
  );
}

/** The 4-Mod Jackpots (AD-49): `core` infers, filters and orders, and this view prints. */
export function Jackpots({ jackpots, isScarceShown, chosenCount, context }: {
  readonly jackpots: readonly RareJewelJackpot[];
  readonly isScarceShown: boolean;
  /** The count of modifiers that the filter holds. */
  readonly chosenCount: number;
  readonly context: Context;
}): JSX.Element {
  const [open, toggle] = useOpenRows();
  const columns = columnsOf(isScarceShown);
  return (
    <>
      {chosenCount < CHOSEN_MODIFIERS_FROM ? undefined : <StatementLine kind="chosen-modifiers">{chosenModifiersText(chosenCount)}</StatementLine>}
      {jackpots.length === 0 ? undefined : (
        <>
          <StatementLine kind="inferred">{JACKPOT_STATEMENT}</StatementLine>
          <BoundedList name="jackpots" rows={jackpots}>
            {(jackpot, index, isLast) => {
              const isOpen = open.has(jackpot.jackpotKey);
              const onToggle = (): void => {
                toggle(jackpot.jackpotKey);
              };
              return (
                <Fragment key={jackpot.jackpotKey}>
                  <JackpotRow jackpot={jackpot} index={index} isLast={isLast} columns={columns} context={context} isOpen={isOpen} onToggle={onToggle} />
                  {isOpen ? <OpenJackpot jackpot={jackpot} context={context} isLast={isLast} /> : undefined}
                </Fragment>
              );
            }}
          </BoundedList>
        </>
      )}
    </>
  );
}
