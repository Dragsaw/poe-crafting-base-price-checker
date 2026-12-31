import type { RareJewelCompletion, RareJewelPairAnchor, RareJewelSynergy, RareJewelSynergyAnchor } from '@poe/core';
import { Fragment, type JSX } from 'react';

import type { StatTexts } from '../list/combination-text';
import { PriceCell, TrustCell } from '../list/expansion/ExpansionLine';
import { markTooltipParts, VERDICT_WORDS, type TrustParts } from '../list/row/trust-words';
import { colors, expansionLineWidths, layout, px, spacing, typeStyle } from '../theme/tokens';
import { BoundedList } from './BoundedList';
import { absentFigure, bestText, hitRateText, medianText, PAIRS_HEADING, ROUGH_MEDIAN_REASON, SINGLES_HEADING } from './mode-copy';
import { FIGURE, MarkedFigure, openingRowStyle, OpenPanel, PanelLine, useOpenRows } from './opening-row';
import { ModifiersCell, RankCell, TYPE_COLUMN, TypeCell } from './row-cells';

const COLUMNS = `${spacing['col-rank']} ${TYPE_COLUMN} minmax(0, 1fr) 148px 176px 134px`;

/** State 58 recedes, as each missing figure does (DESIGN.md `ranked-row.figureMissing`). */
const toneOf = (value: number | undefined, tone: string): string => (value === undefined ? colors['text-tertiary'] : tone);

interface AnchorRowProperties {
  readonly anchor: RareJewelSynergyAnchor;
  readonly index: number;
  readonly isLast: boolean;
  readonly stats: StatTexts;
  /** Only a pair opens. */
  readonly toggle?: { readonly isOpen: boolean; readonly onToggle: () => void };
}

const ROUGH_MEDIAN: TrustParts = { verdict: 'rough', word: VERDICT_WORDS.rough, reason: ROUGH_MEDIAN_REASON };

function AnchorRow({ anchor, index, isLast, stats, toggle }: AnchorRowProperties): JSX.Element {
  const isOpen = toggle?.isOpen === true;
  return (
    <div
      data-anchor-row={anchor.anchorKey}
      data-open={isOpen ? '' : undefined}
      className={toggle === undefined ? undefined : 'fg-row'}
      onClick={toggle?.onToggle}
      style={openingRowStyle(COLUMNS, isLast, isOpen)}
    >
      <RankCell index={index} />
      <TypeCell jewelType={anchor.jewelType} index={index} />
      <ModifiersCell statIds={anchor.statIds} stats={stats} />
      <MarkedFigure name="median" color={toneOf(anchor.medianDivine, colors.text)} parts={anchor.isMedianRough ? ROUGH_MEDIAN : undefined}>
        {medianText(anchor)}
      </MarkedFigure>
      <div data-cell="hit-rate" style={{ ...FIGURE, color: toneOf(anchor.hitRate, colors.text) }}>
        {hitRateText(anchor)}
      </div>
      <MarkedFigure name="best" color={toneOf(anchor.maxDivine, colors['text-secondary'])} parts={anchor.maxTrust === undefined ? undefined : markTooltipParts(anchor.maxTrust)}>
        {bestText(anchor)}
      </MarkedFigure>
    </div>
  );
}

const COMPLETION_COLUMNS = `minmax(0, 1fr) ${expansionLineWidths.price} ${spacing['expansion-trust-cell']}`;

/** One third modifier. */
function CompletionLine({ completion, stats }: { readonly completion: RareJewelCompletion; readonly stats: StatTexts }): JSX.Element {
  const { statId, priceDivine, trust } = completion;
  return (
    <PanelLine name="completion-line" columns={COMPLETION_COLUMNS} statIds={[statId]} stats={stats}>
      <PriceCell price={priceDivine} isDimmed={false} />
      <TrustCell trust={trust} isBelowThreshold={false} />
    </PanelLine>
  );
}

/** The best third modifiers of an open pair, each with one observed price and its trust (AD-49). */
function Completions({ pair, stats, isLast }: { readonly pair: RareJewelPairAnchor; readonly stats: StatTexts; readonly isLast: boolean }): JSX.Element {
  return (
    <OpenPanel name="completions" isLast={isLast}>
      {pair.topCompletions.length === 0 ? <div style={{ ...FIGURE, color: colors['text-tertiary'] }}>{absentFigure(pair)}</div> : undefined}
      {pair.topCompletions.map((completion) => (
        <CompletionLine key={completion.entryKey} completion={completion} stats={stats} />
      ))}
    </OpenPanel>
  );
}

function Heading({ children }: { readonly children: string }): JSX.Element {
  return (
    <div
      data-list-heading=""
      style={{
        ...typeStyle('column-header'),
        color: colors['text-tertiary'],
        textTransform: 'uppercase',
        padding: `${px(layout.s5)} 0 ${px(layout.s2)}`,
        borderBottom: `1px solid ${colors['line-strong']}`,
      }}
    >
      {children}
    </div>
  );
}

/** The Mod-Synergy Summary (AD-49). An open pair stays open while the filters change. */
export function Synergy({ synergy, stats }: { readonly synergy: RareJewelSynergy; readonly stats: StatTexts }): JSX.Element {
  const [open, toggle] = useOpenRows();
  const { singles, pairs } = synergy;
  return (
    <>
      {singles.length === 0 ? undefined : (
        <>
          <Heading>{SINGLES_HEADING}</Heading>
          <BoundedList name="singles" rows={singles}>
            {(anchor, index, isLast) => <AnchorRow key={anchor.anchorKey} anchor={anchor} index={index} isLast={isLast} stats={stats} />}
          </BoundedList>
        </>
      )}
      {pairs.length === 0 ? undefined : (
        <>
          <Heading>{PAIRS_HEADING}</Heading>
          <BoundedList name="pairs" rows={pairs}>
            {(pair, index, isLast) => {
              const isOpen = open.has(pair.anchorKey);
              const onToggle = (): void => {
                toggle(pair.anchorKey);
              };
              return (
                <Fragment key={pair.anchorKey}>
                  <AnchorRow anchor={pair} index={index} isLast={isLast} stats={stats} toggle={{ isOpen, onToggle }} />
                  {isOpen ? <Completions pair={pair} stats={stats} isLast={isLast} /> : undefined}
                </Fragment>
              );
            }}
          </BoundedList>
        </>
      )}
    </>
  );
}
