import type { BadgeContent } from './badge-content.ts';
import type { NoVerdictCause } from './no-verdict-cause.ts';
import type { Verdict } from './verdict.ts';

// The one copy module: every word a Badge or the tray shows lives here. The words are provisional (OQ-35).
const VERDICT_WORDS: Readonly<Record<Verdict, string>> = {
  sell: 'SELL',
  augment: 'AUGMENT',
  vendor: 'VENDOR',
};

const CAUSE_WORDS: Readonly<Record<NoVerdictCause, string>> = {
  'no-item-text': 'no item',
  'item-text-not-parsed': 'not parsed',
  'not-magic': 'not magic',
  unidentified: 'unidentified',
  'no-local-data': 'no data',
  'other-league': 'other league',
  'no-settings-line': 'no settings',
  'settings-line-unreadable': 'bad settings',
  'unrankable-class': 'unrankable',
  'no-weights-file': 'no weights',
  'no-matching-tier': 'no tier',
  'several-tiers': 'several tiers',
  'tap-error': 'error',
};

/** The words a Badge shows. */
export function badgeWords(content: BadgeContent): string {
  return content.kind === 'verdict' ? VERDICT_WORDS[content.verdict] : CAUSE_WORDS[content.cause];
}

const STALE_MARK_WORDS = 'stale data';

/** The stale mark's words (INV-17), or `undefined` for a Badge that carries no mark. */
export function staleMarkWords(content: BadgeContent): string | undefined {
  return content.stale ? STALE_MARK_WORDS : undefined;
}

const APP_TITLE = 'Augment advisor';

/** The tray's words: `localData` is the Local Data version in use, `undefined` for none. */
export function trayWords(localData: string | undefined) {
  const data = localData === undefined ? 'Local Data: none' : `Local Data: ${localData}`;
  return {
    tooltip: `${APP_TITLE}\n${data}`,
    localData: data,
    openLogFolder: 'Open log folder',
    quit: 'Quit',
  } as const;
}
