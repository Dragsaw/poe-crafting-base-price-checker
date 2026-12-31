import type { JSX } from 'react';

import { colors, layout, px, typeStyle } from '../theme/tokens';

/** `{components.list-statement}`: one quiet line. */
export function StatementLine({ kind, children }: { readonly kind: string; readonly children: string }): JSX.Element {
  return (
    <p
      data-list-statement={kind}
      style={{
        ...typeStyle('label'),
        whiteSpace: 'nowrap',
        color: colors['text-secondary'],
        margin: 0,
        padding: `${px(layout.s3)} 0 ${px(layout.s2)}`,
      }}
    >
      {children}
    </p>
  );
}
