import './craft.css';

import type { CraftBoardRow, CraftChance, CraftCompletion } from '@poe/core';
import type { CSSProperties, JSX } from 'react';

import type { StatTexts } from '../../list/combination-text';
import { CombinationText } from '../../list/expansion/CombinationText';
import { FIGURE_WEIGHT } from '../../list/row/ExpectedValueCell';
import { MarkPartsSlot, MarkSlot } from '../../list/row/MarkSlot';
import { VERDICT_WORDS } from '../../list/row/trust-words';
import { TradeLinkMark } from '../../marks/marks';
import { formatDivine } from '../../shared/money';
import { colors, layout, px, spacing, typeStyle } from '../../theme/tokens';
import { FIGURE } from '../opening-row';
import { modifierNames, RankCell, ROW_TONES, statParts, TABULAR, TYPE_COLUMN, TypeCell } from '../row-cells';
import { chanceText, magicSearchLabel, noCompletionText, roughChanceReason, SEARCH_WORD, type CraftList } from './craft-copy';
import { magicSearchHref } from './magic-search-link';

/** 96px for the words, and the slot of the mark. */
const CHANCE_COLUMN = `calc(96px + ${spacing['mark-slot']})`;

/** The headings and the rows of each list share these columns. */
export const CRAFT_GRID: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: `${spacing['col-rank']} ${TYPE_COLUMN} minmax(0, 1fr) ${CHANCE_COLUMN} ${CHANCE_COLUMN} minmax(0, 1.35fr) 92px`,
  columnGap: spacing['col-gap'],
  boxSizing: 'border-box',
};

const LINES: CSSProperties = { ...typeStyle('chase'), display: 'grid', rowGap: px(layout.s1), minWidth: 0, color: colors['rarity-magic-dim'] };

const CHANCE_LOOKS = {
  hit: { ...typeStyle('row-figure'), fontWeight: FIGURE_WEIGHT.emphasised },
  jackpot: typeStyle('line-text'),
} as const;

function ChanceCell({ name, chance }: { readonly name: keyof typeof CHANCE_LOOKS; readonly chance: CraftChance }): JSX.Element {
  const { bound, figure, isNothing } = chanceText(chance);
  const reason = roughChanceReason(chance);
  return (
    <div data-cell={name} style={{ ...CHANCE_LOOKS[name], ...TABULAR, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', whiteSpace: 'nowrap', color: isNothing ? colors['text-tertiary'] : colors.text }}>
      <span>
        {bound === undefined ? undefined : <span style={{ ...typeStyle('label'), color: colors['text-secondary'] }}>{`${bound} `}</span>}
        {figure}
      </span>
      <MarkPartsSlot parts={reason === undefined ? undefined : { verdict: 'rough', word: VERDICT_WORDS.rough, reason }} opens="above" />
    </div>
  );
}

function CompletionLine({ completion, stats }: { readonly completion: CraftCompletion; readonly stats: StatTexts }): JSX.Element {
  return (
    <div data-completion={completion.entryKey} style={{ display: 'flex', alignItems: 'baseline', columnGap: px(layout.s2) }}>
      <span data-cell="third" style={{ flex: '1 1 0', minWidth: 0 }}>
        <CombinationText parts={statParts(completion.statIds, stats)} tones={ROW_TONES} />
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center' }}>
        <span data-cell="price" style={{ ...FIGURE, fontWeight: 500, color: colors.text }}>
          {formatDivine(completion.priceDivine)}
        </span>
        <MarkSlot trust={completion.trust} opens="above" />
      </span>
    </div>
  );
}

export interface CraftRowProperties {
  readonly row: CraftBoardRow;
  readonly index: number;
  readonly isLast: boolean;
  readonly list: CraftList;
  readonly stats: StatTexts;
  readonly league: string;
}

/** One magic jewel to buy. It grows with its modifiers, and the first lines of its cells share a baseline. */
export function CraftRow({ row, index, isLast, list, stats, league }: CraftRowProperties): JSX.Element {
  const { jewelType, statIds, completions } = row;
  return (
    <div
      data-craft-row={row.rowKey}
      style={{
        ...CRAFT_GRID,
        alignItems: 'baseline',
        minHeight: spacing['row-height'],
        padding: `${px(layout.s2)} 0`,
        borderBottom: `1px solid ${isLast ? 'transparent' : colors.line}`,
      }}
    >
      <RankCell index={index} />
      <TypeCell jewelType={jewelType} index={index} />
      <div data-cell="buy" style={LINES}>
        {statIds.map((statId) => (
          <div key={statId} data-buy-modifier="">
            <CombinationText parts={statParts([statId], stats)} tones={ROW_TONES} />
          </div>
        ))}
      </div>
      <ChanceCell name="hit" chance={row.hit} />
      <ChanceCell name="jackpot" chance={row.jackpot} />
      <div data-cell="completions" style={LINES}>
        {completions.length === 0 ? <span style={{ color: colors['text-secondary'] }}>{noCompletionText(list, row)}</span> : undefined}
        {completions.map((completion) => (
          <CompletionLine key={completion.entryKey} completion={completion} stats={stats} />
        ))}
      </div>
      <div data-cell="search">
        <a
          href={magicSearchHref(row, league)}
          target="_blank"
          rel="noopener"
          className="fg-search-link"
          aria-label={magicSearchLabel(jewelType, modifierNames(statIds, stats))}
          style={{ ...typeStyle('trust'), color: colors.accent, whiteSpace: 'nowrap' }}
        >
          {`${SEARCH_WORD} `}
          <span style={{ display: 'inline-flex', verticalAlign: '-0.125em' }}>
            <TradeLinkMark />
          </span>
        </a>
      </div>
    </div>
  );
}
