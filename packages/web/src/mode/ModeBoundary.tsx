import { Component, type JSX, type ReactNode } from 'react';

import { Frame } from '../frame/Frame';
import { ShowMore } from '../shared/ShowMore';
import { StatementLine } from '../shared/StatementLine';

/** EXPERIENCE.md, *Rare Jewels mode*, *Strings*: mode failure (state 57). */
export const MODE_FAILED = 'Rare Jewels cannot be shown. Reload the page, or use Crafting Bases.';
export const RELOAD = 'Reload';

interface ModeBoundaryProperties {
  readonly onReload: () => void;
  readonly children: ReactNode;
}

/** State 57. It catches every error of the mode, so a defect in the mode cannot remove the switch above it. */
export class ModeBoundary extends Component<ModeBoundaryProperties, { readonly hasFailed: boolean }> {
  static getDerivedStateFromError(): { readonly hasFailed: boolean } {
    return { hasFailed: true };
  }

  override state = { hasFailed: false };

  override render(): JSX.Element {
    return this.state.hasFailed ? <ModeFailed onReload={this.props.onReload} /> : <>{this.props.children}</>;
  }
}

function ModeFailed({ onReload }: Pick<ModeBoundaryProperties, 'onReload'>): JSX.Element {
  return (
    <Frame state="failed">
      <div role="alert">
        <StatementLine kind="mode-failed">{MODE_FAILED}</StatementLine>
        <ShowMore name="reload" onToggle={onReload}>
          {RELOAD}
        </ShowMore>
      </div>
    </Frame>
  );
}
