import type { JSX } from 'react';

import { StatementLine } from '../shared/StatementLine';
import type { ListStatement as Statement } from './list-statement';

/** The ranking's statement above the column header (states 23, 25, 35). */
export function ListStatement({ statement }: { readonly statement: Statement }): JSX.Element | undefined {
  return statement.kind === 'none' ? undefined : <StatementLine kind={statement.kind}>{statement.text}</StatementLine>;
}
