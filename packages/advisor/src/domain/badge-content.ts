import type { NoVerdictCause } from './no-verdict-cause.ts';
import { isVerdict, type TapOutcome, type Verdict } from './verdict.ts';

/** What one Badge window paints (AD-35). The renderer computes nothing from it, and it carries no trust mark (INV-14). */
export type BadgeContent =
  | { readonly kind: 'verdict'; readonly verdict: Verdict }
  | { readonly kind: 'no-verdict'; readonly cause: NoVerdictCause };

export function badgeContentOf(outcome: TapOutcome): BadgeContent {
  return isVerdict(outcome) ? { kind: 'verdict', verdict: outcome } : { kind: 'no-verdict', cause: outcome };
}
