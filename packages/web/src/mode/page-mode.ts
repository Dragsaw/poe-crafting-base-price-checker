/** The two modes of the page and the `?mode` parameter that selects one (AD-51). */
export type PageMode = 'crafting-bases' | 'rare-jewels';

const MODE_PARAMETER = 'mode';

/** The mode a query string opens: an absent or unknown value opens Crafting Bases. */
export function modeOf(search: string): PageMode {
  return new URLSearchParams(search).get(MODE_PARAMETER) === 'rare-jewels' ? 'rare-jewels' : 'crafting-bases';
}

/** Puts `mode` in the address with no reload and no history step (AD-51). Crafting Bases is the plain address. */
export function writeMode(mode: PageMode): void {
  const url = new URL(location.href);
  if (mode === 'rare-jewels') {
    url.searchParams.set(MODE_PARAMETER, mode);
  } else {
    url.searchParams.delete(MODE_PARAMETER);
  }
  history.replaceState(history.state, '', url);
}
