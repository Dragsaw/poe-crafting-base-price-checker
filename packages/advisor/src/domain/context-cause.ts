import type { NoVerdictCause } from './no-verdict-cause.ts';
import type { SettingsLineState } from './settings-line-state.ts';

/** The first of AD-40's causes 3 and 5 that holds. Story 4.2 puts *other league* (cause 4) between them. */
export function contextCauseOf(hasLocalData: boolean, settings: SettingsLineState): NoVerdictCause | undefined {
  if (!hasLocalData) {
    return 'no-local-data';
  }
  switch (settings.kind) {
    case 'absent': {
      return 'no-settings-line';
    }
    case 'unreadable': {
      return 'settings-line-unreadable';
    }
    case 'present': {
      return undefined;
    }
  }
}
