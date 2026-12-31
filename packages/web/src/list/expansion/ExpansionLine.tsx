import './expansion.css';

import { Tooltip } from '@mantine/core';
import type { PriceTrust } from '@poe/contracts';
import type { CSSProperties, JSX } from 'react';

import { TradeLinkMark, VerdictMark } from '../../marks/marks';
import { formatDivine } from '../../shared/money';
import { colors, expansionLineGrid, expansionLineWidths, typeStyle } from '../../theme/tokens';
import type { LineOdds, NotCountedCombination } from './class-lines';
import type { AffixPart } from '../combination-text';
import { addsPerAttempt, BELOW_THRESHOLD_NOTE, CURATION_MARKS, oddsText, SHARE_OF_PAYOUT, shareText } from '../format';
import { MISSING_FIGURE } from '../row/ExpectedValueCell';
import { lineTrustParts } from '../row/trust-words';
import { TrustWords } from '../row/TrustWords';
import { CombinationText } from './CombinationText';
import { JOINER } from '../../shared/text';

/** One expansion line as it prints; every fact on it comes from `core` or the dataset. */
export interface LineView {
  readonly key: string;
  /** The Combination; empty on a Raw Base, whose context line names it. */
  readonly text: readonly AffixPart[];
  readonly isPinned: boolean;
  /** The price in Divine, or `undefined` where `—` prints beside the mark. */
  readonly price: number | undefined;
  readonly trust: PriceTrust;
  readonly isBelowThreshold: boolean;
  /** A summand's odds; `undefined` leaves the odds cell empty. */
  readonly odds: LineOdds | undefined;
  /** The trade search, or `undefined` for an empty cell (Interaction 6). */
  readonly tradeHref: string | undefined;
  /** The link's accessible name. */
  readonly tradeLabel: string;
}

const TABULAR: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

/** DESIGN.md `expansion-line.pinnedMark`: a lookup key at 600, never an attention colour. */
const CURATION_MARK: CSSProperties = { fontWeight: 600, color: colors['text-tertiary'] };

/** One line high, a hairline above, nothing cut and nothing that answers the pointer but the odds and ↗. */
const LINE: CSSProperties = {
  ...expansionLineGrid,
  borderTop: `1px solid ${colors.line}`,
  whiteSpace: 'nowrap',
};

export function PriceCell({ price, isDimmed }: { readonly price: number | undefined; readonly isDimmed: boolean }): JSX.Element {
  const isMissing = price === undefined;
  return (
    <div
      data-cell="price"
      style={{
        ...typeStyle('line-text'),
        ...TABULAR,
        textAlign: 'right',
        fontWeight: isMissing || isDimmed ? 400 : 500,
        color: isMissing || isDimmed ? colors['text-tertiary'] : colors.text,
      }}
    >
      {isMissing ? MISSING_FIGURE : formatDivine(price)}
    </div>
  );
}

/** Opens above the odds, right edges aligned, so its own line stays readable (DESIGN.md `odds-tooltip`). */
const ODDS_TOOLTIP_OFFSET = 4;

/** DESIGN.md `expansion-line.odds`: `1 in N`, and `{components.odds-tooltip}` on hover (Interaction 8). */
function OddsCell({ odds }: { readonly odds: LineOdds | undefined }): JSX.Element {
  const style: CSSProperties = { ...typeStyle('trust'), ...TABULAR, textAlign: 'right', color: colors['text-secondary'] };
  if (odds === undefined) {
    return <div data-cell="odds" style={style} />;
  }
  const text = oddsText(odds.probability);
  return (
    <div data-cell="odds" style={style}>
      <Tooltip
        position="top-end"
        offset={ODDS_TOOLTIP_OFFSET}
        label={
          <span data-odds-tooltip="">
            <span style={{ fontWeight: 600, color: colors.text }}>{shareText(odds.contribution, odds.grossPayout)}</span>
            {SHARE_OF_PAYOUT}
            {JOINER}
            {text}
            {JOINER}
            {addsPerAttempt(formatDivine(odds.contribution))}
          </span>
        }
      >
        <span data-odds="" style={{ cursor: 'help', borderBottom: `1px dotted ${colors['text-tertiary']}` }}>
          {text}
        </span>
      </Tooltip>
    </div>
  );
}

/** DESIGN.md `trust-mark.onLine`: the mark, 6px, the word in the mark colour, then ` · <reason>`. */
export function TrustCell({ trust, isBelowThreshold }: { readonly trust: PriceTrust; readonly isBelowThreshold: boolean }): JSX.Element {
  const parts = lineTrustParts(trust);
  // Inline, not flex: a flex item drops the joiner's leading space before `·`.
  const style: CSSProperties = { ...typeStyle('trust'), color: colors['text-secondary'] };
  if (isBelowThreshold) {
    return (
      <div data-cell="trust" style={style}>
        <span data-below-threshold="">{BELOW_THRESHOLD_NOTE}</span>
      </div>
    );
  }
  return (
    <div data-cell="trust" style={style}>
      {parts === undefined ? undefined : (
        <>
          <span data-line-mark={parts.verdict} style={{ display: 'inline-flex', verticalAlign: '-0.125em', marginRight: '6px' }}>
            <VerdictMark verdict={parts.verdict} />
          </span>
          <TrustWords parts={parts} isTagged />
        </>
      )}
    </div>
  );
}

/** DESIGN.md `trade-link`: the drawn ↗ is the whole target; no link leaves the cell empty. */
export function TradeLinkCell({ href, label }: { readonly href: string | undefined; readonly label: string }): JSX.Element {
  return (
    <div data-cell="trade-link" style={{ ...typeStyle('line-text'), display: 'flex', justifyContent: 'center' }}>
      {href === undefined ? undefined : (
        <a className="fg-trade-link" href={href} target="_blank" rel="noopener" aria-label={label}>
          <TradeLinkMark />
        </a>
      )}
    </div>
  );
}

/** `{components.expansion-line}`: states 1–9 and 20. */
export function ExpansionLine({ line }: { readonly line: LineView }): JSX.Element {
  const isDimmed = line.isBelowThreshold;
  return (
    <div
      data-expansion-line=""
      data-verdict={line.trust.verdict}
      data-below-threshold={isDimmed ? '' : undefined}
      style={LINE}
    >
      <div
        data-cell="combination"
        style={{ ...typeStyle('line-text'), color: isDimmed ? colors['text-tertiary'] : colors['rarity-magic'] }}
      >
        {line.isPinned ? (
          <span data-curation="pinned" style={CURATION_MARK}>
            {CURATION_MARKS.pinned}
          </span>
        ) : undefined}
        {line.isPinned && line.text.length > 0 ? ' ' : undefined}
        <CombinationText
          parts={line.text}
          tones={{ tier: isDimmed ? colors['text-tertiary'] : colors['text-secondary'], joiner: colors['text-tertiary'] }}
        />
      </div>
      <PriceCell price={line.price} isDimmed={isDimmed} />
      <OddsCell odds={line.odds} />
      <TrustCell trust={line.trust} isBelowThreshold={isDimmed} />
      <TradeLinkCell href={line.tradeHref} label={line.tradeLabel} />
    </div>
  );
}

/** State 10: struck through, led by `† pruned`, `—`, no trust and no link, then the reason line. */
export function PrunedLine({ text, reason }: { readonly text: readonly AffixPart[]; readonly reason: string }): JSX.Element {
  return (
    <div data-pruned-line="" style={{ borderTop: `1px solid ${colors.line}` }}>
      <div style={{ ...LINE, borderTop: undefined }}>
        <div data-cell="combination" style={{ ...typeStyle('line-text'), color: colors['text-tertiary'] }}>
          <span data-curation="pruned" style={CURATION_MARK}>
            {CURATION_MARKS.pruned}
          </span>{' '}
          <span data-struck="" style={{ textDecoration: 'line-through' }}>
            <CombinationText parts={text} tones={{ tier: colors['text-tertiary'], joiner: colors['text-tertiary'] }} />
          </span>
        </div>
        <PriceCell price={undefined} isDimmed />
        <OddsCell odds={undefined} />
        <div data-cell="trust" />
        <div data-cell="trade-link" />
      </div>
      <div
        data-prune-reason=""
        style={{ ...typeStyle('note'), paddingRight: expansionLineWidths.paddingRight, color: colors['text-tertiary'] }}
      >
        {reason}
      </div>
    </div>
  );
}

/** State 49: dimmed, not struck through, `—`, the reason alone with no mark, no link and no second line. */
export function NotCountedLine({ line }: { readonly line: NotCountedCombination }): JSX.Element {
  return (
    <div data-expansion-line="" data-not-counted="" style={LINE}>
      <div data-cell="combination" style={{ ...typeStyle('line-text'), color: colors['text-tertiary'] }}>
        {line.isPinned ? (
          <span data-curation="pinned" style={CURATION_MARK}>
            {CURATION_MARKS.pinned}
          </span>
        ) : undefined}
        {line.isPinned && line.text.length > 0 ? ' ' : undefined}
        <CombinationText parts={line.text} tones={{ tier: colors['text-tertiary'], joiner: colors['text-tertiary'] }} />
      </div>
      <PriceCell price={undefined} isDimmed />
      <OddsCell odds={undefined} />
      <div data-cell="trust" style={{ ...typeStyle('trust'), color: colors['text-secondary'] }}>
        <span data-not-counted-reason="">{line.reason}</span>
      </div>
      <div data-cell="trade-link" />
    </div>
  );
}
