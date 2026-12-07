import type { NoVerdictCause } from './no-verdict-cause.ts';

export const VERDICTS = ['sell', 'vendor'] as const;

/** E02's Verdicts (INV-12). Story 3.1 adds augment. */
export type Verdict = (typeof VERDICTS)[number];

/** What one tap ends in, as AD-42's line records it. */
export type TapOutcome = Verdict | NoVerdictCause;
