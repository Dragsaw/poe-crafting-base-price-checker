import { Tooltip } from '@mantine/core';
import { useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';

import { CUT_TOOLTIP_OFFSET } from '../list/RankedRow';
import { colors, typeStyle } from '../theme/tokens';

const FULL_TEXT_STYLES = { tooltip: { whiteSpace: 'normal', maxWidth: '480px' } } as const;

function clampStyle(lines: number): CSSProperties {
  return { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden', whiteSpace: 'normal', minWidth: 0 };
}

/** Text held to `lines` lines; only a cut text opens in full on hover (DESIGN.md `chase-cell.cutHover`). */
export function CutText({
  name,
  lines,
  fullText,
  style,
  children,
}: {
  readonly name: string;
  readonly lines: number;
  readonly fullText: ReactNode;
  readonly style?: CSSProperties;
  readonly children: ReactNode;
}): JSX.Element {
  const target = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <div
        ref={target}
        data-cut={name}
        style={{ ...clampStyle(lines), ...style }}
        onPointerEnter={({ currentTarget: cell }) => {
          setOpen(cell.scrollHeight > cell.clientHeight);
        }}
        onPointerLeave={() => {
          setOpen(false);
        }}
      >
        {children}
      </div>
      {/* Mounted only while open: the whole list holds thousands of these cells. */}
      {isOpen ? (
        <Tooltip
          opened
          target={target}
          position="bottom-start"
          offset={CUT_TOOLTIP_OFFSET}
          multiline
          styles={FULL_TEXT_STYLES}
          label={
            <span data-full-text={name} style={{ ...typeStyle('chase'), color: colors.text }}>
              {fullText}
            </span>
          }
        />
      ) : undefined}
    </>
  );
}
