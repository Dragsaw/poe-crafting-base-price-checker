import type { NoVerdictCause } from './no-verdict-cause.ts';

export const VERDICTS = ['sell', 'augment', 'vendor'] as const;

/** The Verdicts of INV-11 and INV-12. */
export type Verdict = (typeof VERDICTS)[number];

/** What one tap ends in, as AD-42's line records it. */
export type TapOutcome = Verdict | NoVerdictCause;

export function isVerdict(outcome: TapOutcome): outcome is Verdict {
  return (VERDICTS as readonly string[]).includes(outcome);
}

const ITEM_TEXT_KEPT: ReadonlySet<TapOutcome> = new Set(['item-text-not-parsed', 'no-matching-tier', 'several-tiers']);

/** The outcomes whose AD-42 line keeps the Item Text, for R-17 fixes. */
export function shouldKeepItemText(outcome: TapOutcome): boolean {
  return ITEM_TEXT_KEPT.has(outcome);
}
