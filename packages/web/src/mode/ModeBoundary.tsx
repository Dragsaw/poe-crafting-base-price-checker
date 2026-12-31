import { Component, type JSX, type ReactNode } from 'react';

import { Frame } from '../frame/Frame';
import { ShowMore } from '../shared/ShowMore';
import { StatementLine } from '../shared/StatementLine';

/** EXPERIENCE.md, *Rare Jewels mode*, *Strings*: chunk failure (state 57). */
export const MODE_NOT_LOADED = 'This mode did not load. Reload the page.';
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
    return this.state.hasFailed ? <ModeNotLoaded onReload={this.props.onReload} /> : <>{this.props.children}</>;
  }
}

function ModeNotLoaded({ onReload }: Pick<ModeBoundaryProperties, 'onReload'>): JSX.Element {
  return (
    <Frame state="failed">
      <div role="alert">
        <StatementLine kind="mode-not-loaded">{MODE_NOT_LOADED}</StatementLine>
        <ShowMore name="reload" onToggle={onReload}>
          {RELOAD}
        </ShowMore>
      </div>
    </Frame>
  );
}
