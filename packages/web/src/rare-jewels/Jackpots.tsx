import type { RareJewelJackpot, RareJewelJackpotConstituent, RareJewelJackpotLift } from '@poe/core';
import { Fragment, type JSX } from 'react';

import { PriceCell, TrustCell } from '../list/expansion/ExpansionLine';
import { VERDICT_WORDS, type TrustParts } from '../list/row/trust-words';
import { StatementLine } from '../shared/StatementLine';
import { JOINER } from '../shared/text';
import { colors, expansionLineWidths, layout, px, spacing, typeStyle } from '../theme/tokens';
import { BoundedList } from './BoundedList';
import { ExplainedFigure } from './ExplainedFigure';
import {
  chosenModifiersText,
  COHERENCE_MEANING,
  coherenceText,
  inferredText,
  JACKPOT_STATEMENT,
  LIFT_MEANING,
  liftText,
  LOW_LIFT_WARNING,
  NO_LIFT,
  roughPricesReason,
  SCARCE_WARNING,
  scarceCountText,
  scoreText,
} from './mode-copy';
import { FIGURE, MarkedFigure, openingRowStyle, OpenPanel, PanelLine, useOpenRows } from './opening-row';
import { ModifiersCell, RankCell, TripleLink, TYPE_COLUMN, TypeCell, type RowContext } from './row-cells';

type Context = Pick<RowContext, 'stats' | 'activeLeague'>;

/** Score with its mark slot, coherence, inferred. The second holds `coherence < 0.01`. */
const FIGURE_WIDTHS = ['134px', '116px', '80px'] as const;
const FIGURE_COLUMNS = FIGURE_WIDTHS.join(' ');
const GAP = ` + ${spacing['col-gap']} + `;
const FIGURES_WIDTH = `calc(${FIGURE_WIDTHS.join(GAP)})`;
const COLUMNS = `${spacing['col-rank']} ${TYPE_COLUMN} minmax(0, 1fr) ${FIGURES_WIDTH}`;

const LINE_COLUMNS = `minmax(0, 1fr) ${expansionLineWidths.price} ${spacing['expansion-trust-cell']} ${expansionLineWidths.link}`;

/** A lower lift takes the warning words (PA-7). */
const LOW_LIFT = 0.5;

const CHOSEN_MODIFIERS_FROM = 3;

const statIdsOf = ({ prefixStatIds, suffixStatIds }: RareJewelJackpot): readonly string[] => [...prefixStatIds, ...suffixStatIds];

/** The worst mark of the priced triples (PA-10). `core` gives a priced triple no verdict but current and rough. */
function worstMark({ constituents, coverage }: RareJewelJackpot): TrustParts | undefined {
  const rough = constituents.filter(({ price, trust }) => price.state === 'priced' && trust.verdict !== 'current').length;
  return rough === 0 ? undefined : { verdict: 'rough', word: VERDICT_WORDS.rough, reason: roughPricesReason(rough, coverage) };
}

/** The scarce warning stands under the figures: beside them it would cut the names of most rows. */
function Figures({ jackpot }: { readonly jackpot: RareJewelJackpot }): JSX.Element {
  const { coverage } = jackpot;
  const note = { ...typeStyle('label'), color: colors['text-secondary'], whiteSpace: 'nowrap' } as const;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: FIGURE_COLUMNS, columnGap: spacing['col-gap'], alignItems: 'center' }}>
      <MarkedFigure name="score" color={colors.text} parts={worstMark(jackpot)}>
        {scoreText(jackpot.jackpotScoreDivine)}
      </MarkedFigure>
      <div data-cell="coherence" style={{ ...FIGURE, color: colors['text-secondary'] }}>
        <ExplainedFigure name="coherence" meaning={COHERENCE_MEANING}>
          {coherenceText(jackpot.coherenceRatio)}
        </ExplainedFigure>
      </div>
      <div data-cell="inferred" style={note}>
        {inferredText(coverage)}
      </div>
      {coverage === 4 ? undefined : (
        <div data-cell="scarce" style={{ ...note, gridColumn: '1 / -1', textAlign: 'right' }}>
          {SCARCE_WARNING}
        </div>
      )}
    </div>
  );
}

interface JackpotRowProperties {
  readonly jackpot: RareJewelJackpot;
  readonly index: number;
  readonly isLast: boolean;
  readonly context: Context;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
}

function JackpotRow({ jackpot, index, isLast, context, isOpen, onToggle }: JackpotRowProperties): JSX.Element {
  return (
    <div data-jackpot-row={jackpot.jackpotKey} data-open={isOpen ? '' : undefined} className="fg-row" onClick={onToggle} style={openingRowStyle(COLUMNS, isLast, isOpen)}>
      <RankCell index={index} />
      <TypeCell jewelType={jackpot.jewelType} index={index} />
      <ModifiersCell statIds={statIdsOf(jackpot)} stats={context.stats} />
      <Figures jackpot={jackpot} />
    </div>
  );
}

/** In the order of the row, not of the entry, so the modifier that a triple leaves out is easy to see. */
function TripleLine({ triple, rowStatIds, context }: { readonly triple: RareJewelJackpotConstituent; readonly rowStatIds: readonly string[]; readonly context: Context }): JSX.Element {
  const { leftOutStatId, price, trust } = triple;
  return (
    <PanelLine name="constituent-line" columns={LINE_COLUMNS} statIds={rowStatIds.filter((statId) => statId !== leftOutStatId)} stats={context.stats}>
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
        <ExplainedFigure name="lift" meaning={LIFT_MEANING}>
          {liftText(lift)}
        </ExplainedFigure>
        {isLow ? `${JOINER}${LOW_LIFT_WARNING}` : undefined}
      </div>
    </PanelLine>
  );
}

function OpenJackpot({ jackpot, context, isLast }: { readonly jackpot: RareJewelJackpot; readonly context: Context; readonly isLast: boolean }): JSX.Element {
  const { constituents, lift } = jackpot;
  return (
    <OpenPanel name="open-jackpot" isLast={isLast}>
      {constituents.map((triple) => (
        <TripleLine key={triple.entryKey} triple={triple} rowStatIds={statIdsOf(jackpot)} context={context} />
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
export function Jackpots({ jackpots, chosenCount, isScarceShown, context }: {
  readonly jackpots: readonly RareJewelJackpot[];
  readonly chosenCount: number;
  readonly isScarceShown: boolean;
  readonly context: Context;
}): JSX.Element {
  const [open, toggle] = useOpenRows();
  const fullCount = jackpots.filter(({ coverage }) => coverage === 4).length;
  return (
    <>
      {chosenCount < CHOSEN_MODIFIERS_FROM ? undefined : <StatementLine kind="chosen-modifiers">{chosenModifiersText(chosenCount)}</StatementLine>}
      {jackpots.length === 0 ? undefined : (
        <>
          <StatementLine kind="inferred">{JACKPOT_STATEMENT}</StatementLine>
          {isScarceShown ? <StatementLine kind="scarce-count">{scarceCountText(jackpots.length - fullCount, fullCount)}</StatementLine> : undefined}
          <BoundedList name="jackpots" rows={jackpots}>
            {(jackpot, index, isLast) => {
              const isOpen = open.has(jackpot.jackpotKey);
              const onToggle = (): void => {
                toggle(jackpot.jackpotKey);
              };
              return (
                <Fragment key={jackpot.jackpotKey}>
                  <JackpotRow jackpot={jackpot} index={index} isLast={isLast} context={context} isOpen={isOpen} onToggle={onToggle} />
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
