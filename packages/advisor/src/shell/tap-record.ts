import { z } from 'zod';

import { SettingsLineSchema } from '@poe/contracts';

import { NO_VERDICT_CAUSES } from '../domain/no-verdict-cause.ts';
import type { SettingsLineState } from '../domain/settings-line-state.ts';
import { VERDICTS } from '../domain/verdict.ts';

/** `timed-out`: the read passed the tap's bound and was decided as unreadable. */
const SETTINGS_LINE_GAPS = ['absent', 'unreadable', 'timed-out'] as const;

/** AD-42's tap line. Times are absolute `performance.now()` milliseconds of the main process. */
/** Why a tap sent no copy although its key-down passed the gate: re-checked at send time (AD-34). */
const COPY_SKIPS = ['game-not-in-front', 'ctrl-released'] as const;

export type CopySkip = (typeof COPY_SKIPS)[number];

export const TapRecordSchema = z.object({
  /** Wall-clock instant of the tap, ISO-8601 UTC. */
  at: z.string(),
  t0: z.number(),
  copySent: z.number().nullable(),
  clipboardChange: z.number().nullable(),
  badgeShown: z.number().nullable(),
  /** A Verdict or a `NoVerdictCause`; `empty` only on lines written before story 2.5, `one-modifier` before story 3.2. */
  outcome: z.enum(['empty', 'one-modifier', ...VERDICTS, ...NO_VERDICT_CAUSES]),
  /** Set when the send-time check withheld the copy; the outcome is then *no item text*. */
  copySkipped: z.enum(COPY_SKIPS).nullable(),
  appVersion: z.string(),
  /** The version of the Local Data in use, `null` for none. */
  localData: z.string().nullable(),
  /** The Badge carried INV-17's stale mark; absent on lines written before story 4.1. */
  stale: z.boolean().optional(),
  /** The Settings Line the tap read; absent on lines written before story 2.4. */
  settings: z.union([SettingsLineSchema, z.enum(SETTINGS_LINE_GAPS)]).optional(),
  /** The copied Item Text, kept only for *Item Text not parsed* and a tier cause, for R-17 fixes (AD-42); capped at `ITEM_TEXT_MAX`. */
  itemText: z.string().optional(),
  /** The thrown message of a *tap error*, capped at `ERROR_MAX`. */
  error: z.string().optional(),
});

export type TapRecord = z.infer<typeof TapRecordSchema>;

/** The handler's view of a line: a time it never took is `undefined`. */
export interface TapRecordInput {
  readonly at: string;
  readonly t0: number;
  readonly copySent: number | undefined;
  readonly clipboardChange: number | undefined;
  readonly badgeShown: number | undefined;
  readonly outcome: TapRecord['outcome'];
  readonly copySkipped?: CopySkip;
  readonly appVersion: string;
  readonly localData?: string;
  readonly stale?: boolean;
  readonly settings?: SettingsLineState | { readonly kind: 'timed-out' };
  readonly itemText?: string;
  readonly error?: string;
}

/** The clipboard can hold any text; an advanced copy is far shorter than this. */
export const ITEM_TEXT_MAX = 4096;
export const ERROR_MAX = 500;

// eslint-disable-next-line unicorn/no-null -- boundary: AD-42's line keeps a missing time as JSON `null`, which `undefined` would drop.
const JSON_NULL = null;

export function formatTapRecord(input: TapRecordInput): string {
  const { settings, ...rest } = input;
  const record: TapRecord = {
    ...rest,
    copySent: input.copySent ?? JSON_NULL,
    clipboardChange: input.clipboardChange ?? JSON_NULL,
    badgeShown: input.badgeShown ?? JSON_NULL,
    copySkipped: input.copySkipped ?? JSON_NULL,
    localData: input.localData ?? JSON_NULL,
    itemText: input.itemText?.slice(0, ITEM_TEXT_MAX),
    error: input.error?.slice(0, ERROR_MAX),
    ...(settings !== undefined && { settings: settings.kind === 'present' ? settings.settings : settings.kind }),
  };
  return JSON.stringify(record);
}
