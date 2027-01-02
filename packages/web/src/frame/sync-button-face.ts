import { plural } from '../shared/text';
import { compactAge } from '../shared/time';
import type { ProblemSummary } from './problem-summary';
import { count, type ProblemMark } from './segments';
import { NOT_SYNCED_YET, SYNCED_LABEL } from './trust-copy';

/** What the sync button prints: the problem count in place of the age, never both (state 31). */
export type SyncButtonFace =
  | { readonly kind: 'problem'; readonly mark: ProblemMark; readonly text: string }
  | { readonly kind: 'synced'; readonly text: string }
  | { readonly kind: 'not-synced'; readonly text: string };

/** The healthy face: the sync age, or that it is unknown. Rare Jewels prints its text with no button. */
export function syncAgeFace(at: number | undefined, now: number): Exclude<SyncButtonFace, { readonly kind: 'problem' }> {
  return at === undefined
    ? { kind: 'not-synced', text: NOT_SYNCED_YET }
    : { kind: 'synced', text: `${SYNCED_LABEL} ${compactAge(now - at)}` };
}

export function syncButtonFace(problems: ProblemSummary, at: number | undefined, now: number): SyncButtonFace {
  if (problems.kind !== undefined) {
    const total = problems.broken + problems.starved;
    return { kind: 'problem', mark: problems.kind, text: `${count(total)} ${plural(total, 'problem', 'problems')}` };
  }
  return syncAgeFace(at, now);
}
