/** The closed set of No-Verdict causes (AD-40). Later stories add members in AD-40's order. */
export const NO_VERDICT_CAUSES = ['no-item-text'] as const;

export type NoVerdictCause = (typeof NO_VERDICT_CAUSES)[number];
