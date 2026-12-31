import { Tooltip } from '@mantine/core';
import { useRef, useState, type JSX } from 'react';

import { colors, typeStyle } from '../theme/tokens';

const MEANING_STYLES = { tooltip: { ...typeStyle('trust'), color: colors['text-secondary'], whiteSpace: 'normal', maxWidth: '340px' } } as const;

/** A figure whose word needs an explanation, in the look and place of the odds (DESIGN.md `expansion-line.odds`, `odds-tooltip`). */
export function ExplainedFigure({ name, meaning, children }: { readonly name: string; readonly meaning: string; readonly children: string }): JSX.Element {
  const target = useRef<HTMLSpanElement>(null);
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <span
        ref={target}
        data-explained={name}
        style={{ cursor: 'help', borderBottom: `1px dotted ${colors['text-tertiary']}` }}
        onPointerEnter={() => {
          setOpen(true);
        }}
        onPointerLeave={() => {
          setOpen(false);
        }}
      >
        {children}
      </span>
      {/* Mounted only while open: the whole list holds more than a thousand of these figures. */}
      {isOpen ? <Tooltip opened target={target} position="top-start" offset={4} multiline styles={MEANING_STYLES} label={<span data-meaning={name}>{meaning}</span>} /> : undefined}
    </>
  );
}
