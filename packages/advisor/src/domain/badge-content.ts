import type { NoVerdictCause } from './no-verdict-cause.ts';
import { isVerdict, type TapOutcome, type Verdict } from './verdict.ts';

/**
 * What one Badge window paints (AD-35). The renderer computes nothing from it. It carries no trust mark (INV-14):
 * `stale` is AD-36's stale mark (INV-17), not a trust mark.
 */
export type BadgeContent =
  | { readonly kind: 'verdict'; readonly verdict: Verdict; readonly stale: boolean }
  | { readonly kind: 'no-verdict'; readonly cause: NoVerdictCause; readonly stale: boolean };

/** `isStale` is AD-36's mark only: it never changes the Verdict or the cause. */
export function badgeContentOf(outcome: TapOutcome, isStale: boolean): BadgeContent {
  return isVerdict(outcome)
    ? { kind: 'verdict', verdict: outcome, stale: isStale }
    : { kind: 'no-verdict', cause: outcome, stale: isStale };
}
