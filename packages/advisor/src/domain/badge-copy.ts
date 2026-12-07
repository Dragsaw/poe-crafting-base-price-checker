import type { BadgeContent } from './badge-content.ts';
import type { NoVerdictCause } from './no-verdict-cause.ts';

// The one copy module: every word a Badge shows lives here. The words are provisional (OQ-35).
const CAUSE_WORDS: Readonly<Record<NoVerdictCause, string>> = {
  'no-item-text': 'no item',
  'no-local-data': 'no data',
  'no-settings-line': 'no settings',
  'settings-line-unreadable': 'bad settings',
};

/** The words a Badge shows, or the empty string for an empty Badge. */
export function badgeWords(content: BadgeContent): string {
  return content.kind === 'empty' ? '' : CAUSE_WORDS[content.cause];
}
