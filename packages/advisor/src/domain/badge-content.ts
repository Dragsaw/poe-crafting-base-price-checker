import type { NoVerdictCause } from './no-verdict-cause.ts';

/** What one Badge window paints (AD-35). The renderer computes nothing from it. */
export type BadgeContent =
  | { readonly kind: 'empty' }
  | { readonly kind: 'no-verdict'; readonly cause: NoVerdictCause };
