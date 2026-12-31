/** The trade API's own search limits, kept as evidence for the operator (OQ-49, AD-46). */

import type { PacingState } from '../trade/client.ts';
import { SEARCH_LANE } from '../trade/endpoints.ts';

interface SearchLimit {
  readonly hits: number;
  readonly seconds: number;
}

interface SearchLimitRule {
  readonly name: string;
  readonly limits: readonly SearchLimit[];
}

export interface SearchLimits {
  /** When the answer that carried them arrived, not when they were written. */
  readonly at: string;
  readonly rules: readonly SearchLimitRule[];
}

/** Fresh objects: a downgrade resets the ledger in place, and the caller redacts in place. */
export function searchLimitsOf(pacing: PacingState): SearchLimits | undefined {
  const policy = pacing.lanePolicies.get(SEARCH_LANE);
  const observation = policy === undefined ? undefined : pacing.ledger[policy];
  if (observation === undefined) {
    return undefined;
  }
  const { observedAt: at } = observation;
  return {
    at,
    // The ledger also keeps rules that only an older answer named.
    rules: observation.rules
      .filter((rule) => rule.observedAt === at)
      .map(({ name, buckets }) => ({ name, limits: buckets.map(({ hits, seconds }) => ({ hits, seconds })) })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isLimit(value: unknown): value is SearchLimit {
  return isRecord(value) && typeof value['hits'] === 'number' && typeof value['seconds'] === 'number';
}

function isRule(value: unknown): value is SearchLimitRule {
  const limits = isRecord(value) ? value['limits'] : undefined;
  return (
    isRecord(value) &&
    typeof value['name'] === 'string' &&
    Array.isArray(limits) &&
    limits.every((limit) => isLimit(limit))
  );
}

/** `undefined` for any other shape: the status file is a diagnostic, never a reason to fail. */
export function parseSearchLimits(value: unknown): SearchLimits | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { at, rules } = value;
  return typeof at === 'string' && Array.isArray(rules) && rules.every((rule) => isRule(rule))
    ? { at, rules }
    : undefined;
}

export function describeSearchLimits({ at, rules }: SearchLimits): string {
  const described = rules.map(({ name, limits }) => {
    const figures = limits.map(({ hits, seconds }) => `${String(hits)} per ${String(seconds)} s`);
    return `${name} ${figures.join(', ')}`;
  });
  return `${described.join('; ')} (at ${at})`;
}
