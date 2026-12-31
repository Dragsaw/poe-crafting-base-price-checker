import { lazy, Suspense, useCallback, useEffect, useState, type JSX } from 'react';

import { App } from '../App';
import { ModeBoundary } from './ModeBoundary';
import { ModeSwitch } from './ModeSwitch';
import { modeOf, writeMode, type PageMode } from './page-mode';
import { PendingFrame } from './PendingFrame';

// The one import of `rare-jewels/`: a static one would put the mode in the Crafting Bases script (INV-16).
const RareJewels = lazy(async () => {
  const module = await import('../rare-jewels/RareJewels');
  return { default: module.RareJewels };
});

function reloadPage(): void {
  location.reload();
}

/** Reads `?mode` and mounts one mode under the switch (AD-51). */
export function PageRouter({ onReload = reloadPage }: { readonly onReload?: () => void }): JSX.Element {
  const [mode, changeMode] = usePageMode();
  return (
    <>
      <ModeSwitch mode={mode} onChange={changeMode} />
      {mode === 'crafting-bases' ? (
        <App />
      ) : (
        <ModeBoundary onReload={onReload}>
          <Suspense fallback={<PendingFrame />}>
            <RareJewels />
          </Suspense>
        </ModeBoundary>
      )}
    </>
  );
}

function usePageMode(): readonly [PageMode, (mode: PageMode) => void] {
  const [mode, setMode] = useState(() => modeOf(location.search));
  useEffect(() => {
    const follow = (): void => {
      setMode(modeOf(location.search));
    };
    addEventListener('popstate', follow);
    return () => {
      removeEventListener('popstate', follow);
    };
  }, []);
  const changeMode = useCallback((next: PageMode) => {
    writeMode(next);
    setMode(next);
  }, []);
  return [mode, changeMode];
}
