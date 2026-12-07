/**
 * The closed set of No-Verdict causes, in AD-40's order. `tap-error` comes last: AD-40 has no member
 * for a step that throws, and the spine's *Errors* convention asks for a No-Verdict.
 */
export const NO_VERDICT_CAUSES = [
  'no-item-text',
  'item-text-not-parsed',
  'not-magic',
  'unidentified',
  'no-local-data',
  'other-league',
  'no-settings-line',
  'settings-line-unreadable',
  'unrankable-class',
  'no-weights-file',
  'no-matching-tier',
  'several-tiers',
  'tap-error',
] as const;

export type NoVerdictCause = (typeof NO_VERDICT_CAUSES)[number];
