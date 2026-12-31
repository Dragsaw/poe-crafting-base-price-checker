import '../list/list.css';

import type { RareJewelCompletion, RareJewelPairAnchor, RareJewelSynergy, RareJewelSynergyAnchor } from '@poe/core';
import { Fragment, useState, type CSSProperties, type JSX } from 'react';

import type { StatTexts } from '../list/combination-text';
import { CombinationText } from '../list/expansion/CombinationText';
import { PriceCell, TrustCell } from '../list/expansion/ExpansionLine';
import { MarkPartsSlot } from '../list/row/MarkSlot';
import { markTooltipParts, VERDICT_WORDS, type TrustParts } from '../list/row/trust-words';
import { colors, expansionLineWidths, layout, px, spacing, typeStyle } from '../theme/tokens';
import { BoundedList } from './BoundedList';
import { absentFigure, bestText, hitRateText, medianText, PAIRS_HEADING, ROUGH_MEDIAN_REASON, SINGLES_HEADING } from './mode-copy';
import { ModifiersCell, RankCell, rowStyle, statParts, TABULAR, TYPE_COLUMN, TypeCell } from './row-cells';

const COLUMNS = `${spacing['col-rank']} ${TYPE_COLUMN} minmax(0, 1fr) 148px 176px 134px`;

const FIGURE: CSSProperties = { ...typeStyle('line-text'), ...TABULAR, whiteSpace: 'nowrap' };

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

/** A figure and the slot of its mark, reserved on every row so the figures end at one x. */
function MarkedFigure({ name, color, parts, children }: { readonly name: string; readonly color: string; readonly parts: TrustParts | undefined; readonly children: string }): JSX.Element {
  return (
    <div data-cell={name} style={{ ...FIGURE, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', color }}>
      <span>{children}</span>
      <MarkPartsSlot parts={parts} opens="above" />
    </div>
  );
}

function openStyle(isOpen: boolean): CSSProperties {
  // The shorthand, as `rowStyle` sets it: React clears a lone `borderBottomColor` to the text colour.
  return isOpen ? { borderBottom: '1px solid transparent', boxShadow: `inset ${spacing['open-row-bar']} 0 0 ${colors.accent}` } : {};
}

function AnchorRow({ anchor, index, isLast, stats, toggle }: AnchorRowProperties): JSX.Element {
  const isOpen = toggle?.isOpen === true;
  return (
    <div
      data-anchor-row={anchor.anchorKey}
      data-open={isOpen ? '' : undefined}
      className={toggle === undefined ? undefined : 'fg-row'}
      onClick={toggle?.onToggle}
      style={{ ...rowStyle(COLUMNS, isLast), ...openStyle(isOpen) }}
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

/** One third modifier. A long name wraps, because it has no other place to show in full. */
function CompletionLine({ completion, stats }: { readonly completion: RareJewelCompletion; readonly stats: StatTexts }): JSX.Element {
  const { statId, priceDivine, trust } = completion;
  return (
    <div
      data-completion-line=""
      style={{
        display: 'grid',
        gridTemplateColumns: COMPLETION_COLUMNS,
        columnGap: spacing['col-gap'],
        alignItems: 'center',
        minHeight: spacing['line-height-expansion'],
        borderTop: `1px solid ${colors.line}`,
      }}
    >
      <div data-cell="combination" style={{ ...typeStyle('line-text'), color: colors['rarity-magic'] }}>
        <CombinationText parts={statParts([statId], stats)} />
      </div>
      <PriceCell price={priceDivine} isDimmed={false} />
      <TrustCell trust={trust} isBelowThreshold={false} />
    </div>
  );
}

/** The best third modifiers of an open pair, each with one observed price and its trust (AD-49). */
function Completions({ pair, stats, isLast }: { readonly pair: RareJewelPairAnchor; readonly stats: StatTexts; readonly isLast: boolean }): JSX.Element {
  return (
    <div
      data-completions=""
      style={{
        padding: `6px 0 14px ${spacing['expansion-indent']}`,
        background: colors.surface,
        borderBottom: isLast ? undefined : `1px solid ${colors.line}`,
        boxShadow: `inset ${spacing['open-row-bar']} 0 0 ${colors.accent}`,
      }}
    >
      {pair.topCompletions.length === 0 ? <div style={{ ...FIGURE, color: colors['text-tertiary'] }}>{absentFigure(pair)}</div> : undefined}
      {pair.topCompletions.map((completion) => (
        <CompletionLine key={completion.entryKey} completion={completion} stats={stats} />
      ))}
    </div>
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
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (key: string): void => {
    setOpen((current) => (current.has(key) ? current.difference(new Set([key])) : current.union(new Set([key]))));
  };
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
