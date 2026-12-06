import { parseSettingsLine, type SettingsLine } from '@poe/contracts';

/** What the Verdict assembly learns from the saved filter (AD-37, AD-40). */
export type SettingsLineState =
  | { readonly kind: 'present'; readonly settings: SettingsLine }
  | { readonly kind: 'absent' }
  | { readonly kind: 'unreadable' };

/** `undefined` is a file with no first line to read: no file at all. */
export function settingsLineStateOf(firstLine: string | undefined): SettingsLineState {
  if (firstLine === undefined) {
    return { kind: 'absent' };
  }
  const parsed = parseSettingsLine(firstLine);
  if (parsed.ok) {
    return { kind: 'present', settings: parsed.settings };
  }
  return { kind: parsed.reason === 'no-prefix' ? 'absent' : 'unreadable' };
}
