import { z } from 'zod';

import { NO_VERDICT_CAUSES } from '../domain/no-verdict-cause.ts';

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
  /** `empty` until the Verdict stories; otherwise a `NoVerdictCause`. */
  outcome: z.enum(['empty', ...NO_VERDICT_CAUSES]),
  /** Set when the send-time check withheld the copy; the outcome is then *no item text*. */
  copySkipped: z.enum(COPY_SKIPS).nullable(),
  appVersion: z.string(),
  /** The Local Data version; `null` until AD-36 lands. */
  localData: z.null(),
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
}

// eslint-disable-next-line unicorn/no-null -- boundary: AD-42's line keeps a missing time as JSON `null`, which `undefined` would drop.
const JSON_NULL = null;

export function formatTapRecord(input: TapRecordInput): string {
  const record: TapRecord = {
    ...input,
    copySent: input.copySent ?? JSON_NULL,
    clipboardChange: input.clipboardChange ?? JSON_NULL,
    badgeShown: input.badgeShown ?? JSON_NULL,
    copySkipped: input.copySkipped ?? JSON_NULL,
    localData: JSON_NULL,
  };
  return JSON.stringify(record);
}
