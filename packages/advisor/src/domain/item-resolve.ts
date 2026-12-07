import { defenceLettersOf } from '@poe/contracts';
import type { DefenceLetter, ItemClass, ModifierReference, StatId, TrackedEntry } from '@poe/contracts';

import type { ModifierSlot, NumberToken, ParsedItem, StatLine } from './item-text.ts';
import type { StatIndex } from './stat-index.ts';

// The parsed item resolved to the class and stat ids the trade search reads (AD-38).

interface RolledValue {
  readonly value: number;
  readonly range: readonly [number, number];
}

/** An unshared text always keeps its one id; `statId` is `undefined` only for a shared text no tracked entry of the class names (AD-38). */
interface ResolvedLine {
  readonly text: string;
  readonly statId: StatId | undefined;
  /** Every catalogue id of the matched text: the Matched Tier reads a shared text by any of them. */
  readonly statIds: readonly StatId[];
  readonly values: readonly RolledValue[];
}

export interface ResolvedModifier {
  readonly slot: ModifierSlot;
  readonly name: string;
  readonly tier: number;
  readonly lines: readonly ResolvedLine[];
}

export interface ResolvedItem {
  readonly item: ParsedItem;
  readonly itemClass: ItemClass;
  readonly modifiers: readonly ResolvedModifier[];
}

export type ItemResolveFailureReason = 'class-ambiguous' | 'class-unmatched' | 'stat-ambiguous' | 'stat-unknown';

interface ItemResolveFailure {
  readonly ok: false;
  readonly reason: ItemResolveFailureReason;
  readonly detail: string;
}

export type ItemResolve = ItemResolveFailure | { readonly ok: true; readonly item: ResolvedItem };

export interface ResolveSources {
  readonly classes: readonly ItemClass[];
  readonly stats: StatIndex;
  readonly tracked: readonly TrackedEntry[];
}

const REDUCED = /\breduced\b/;

function fail(reason: ItemResolveFailureReason, detail: string): ItemResolveFailure {
  return { ok: false, reason, detail };
}

function underscored(name: string): string {
  return name.replaceAll(' ', '_');
}

function isSameLetters(a: ReadonlySet<DefenceLetter>, b: ReadonlySet<DefenceLetter>): boolean {
  return a.size === b.size && a.isSubsetOf(b);
}

function isClassOf(pair: ItemClass, item: ParsedItem, isAllPlain: boolean): boolean {
  const family = underscored(item.itemClass);
  const letters = defenceLettersOf(pair.className);
  if (letters === undefined) {
    return pair.className === family || (isAllPlain && pair.className === underscored(item.baseType));
  }
  const pairFamily = pair.className.split('_').slice(0, -letters.size).join('_');
  return pairFamily === family && isSameLetters(letters, item.defences);
}

export function resolveClass(item: ParsedItem, classes: readonly ItemClass[]): ItemClass | ItemResolveFailure {
  const suffixed = new Set(
    classes.filter((pair) => defenceLettersOf(pair.className) !== undefined).map((pair) => pair.categoryId),
  );
  // Keyed by pair: the caller may join tracked and weights pairs, which repeat.
  const matches = new Map(
    classes
      .filter((pair) => isClassOf(pair, item, !suffixed.has(pair.categoryId)))
      .map((pair) => [`${pair.categoryId}/${pair.className}`, pair] as const),
  );
  const [only] = matches.values();
  if (only === undefined) {
    return fail('class-unmatched', `${item.itemClass} / ${item.baseType}`);
  }
  return matches.size > 1 ? fail('class-ambiguous', matches.keys().toArray().join(', ')) : only;
}

interface Candidate {
  readonly text: string;
  readonly values: readonly RolledValue[];
}

function ordered(a: number, b: number): readonly [number, number] {
  return [Math.min(a, b), Math.max(a, b)];
}

function rolled(token: NumberToken): RolledValue {
  const [low, high] = token.range ?? [token.value, token.value];
  return { value: token.value, range: ordered(low, high) };
}

/** Each token as `#`, as `+#` where printed with `+`, or, with no range, as literal text. */
function candidatesOf(line: StatLine): Candidate[] {
  let partial: Candidate[] = [{ text: '', values: [] }];
  let cursor = 0;
  for (const token of line.tokens) {
    const before = line.text.slice(cursor, token.start);
    const value = rolled(token);
    const pieces: Candidate[] = [{ text: '#', values: [value] }];
    if (token.sign === '+') {
      pieces.push({ text: '+#', values: [value] });
    }
    if (token.range === undefined) {
      pieces.push({ text: line.text.slice(token.start, token.end), values: [] });
    }
    partial = partial.flatMap((head) =>
      pieces.map((piece) => ({ text: head.text + before + piece.text, values: [...head.values, ...piece.values] })),
    );
    cursor = token.end;
  }
  const after = line.text.slice(cursor);
  return partial.map((candidate) => ({ text: candidate.text + after, values: candidate.values }));
}

/** GM-53: a negative roll of an `increased` stat prints as `reduced` with the range reversed. */
function asIncreased(candidate: Candidate): Candidate {
  return {
    text: candidate.text.replace(REDUCED, 'increased'),
    values: candidate.values.map(({ value, range }) => ({ value: -value, range: ordered(-range[0], -range[1]) })),
  };
}

function hitsOf(candidates: readonly Candidate[], stats: StatIndex): Candidate[] {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    if (seen.has(candidate.text) || !stats.has(candidate.text)) {
      return false;
    }
    seen.add(candidate.text);
    return true;
  });
}

function resolveLine(line: StatLine, stats: StatIndex, trackedIds: ReadonlySet<StatId>): ItemResolveFailure | ResolvedLine {
  const candidates = candidatesOf(line);
  let hits = hitsOf(candidates, stats);
  if (hits.length === 0) {
    hits = hitsOf(
      candidates.filter((candidate) => REDUCED.test(candidate.text)).map((candidate) => asIncreased(candidate)),
      stats,
    );
  }
  const [hit] = hits;
  if (hit === undefined) {
    return fail('stat-unknown', line.text);
  }
  if (hits.length > 1) {
    return fail('stat-ambiguous', hits.map((candidate) => candidate.text).join(' | '));
  }
  const ids = stats.get(hit.text) ?? [];
  const kept = ids.length > 1 ? ids.filter((id) => trackedIds.has(id)) : ids;
  return kept.length > 1
    ? fail('stat-ambiguous', `${hit.text}: ${kept.join(', ')}`)
    : { text: line.text, statId: kept[0], statIds: ids, values: hit.values };
}

function statIdsOf(reference: ModifierReference): StatId[] {
  return reference.kind === 'hybrid' ? reference.lines.map((line) => line.statId) : [reference.statId];
}

function trackedIdsOf(itemClass: ItemClass, tracked: readonly TrackedEntry[]): Set<StatId> {
  return new Set(
    tracked
      .filter((entry) => entry.categoryId === itemClass.categoryId && entry.className === itemClass.className)
      .flatMap((entry) => (entry.kind === 'crafted' ? [...statIdsOf(entry.prefix), ...statIdsOf(entry.suffix)] : [])),
  );
}

export function resolveItem(item: ParsedItem, sources: ResolveSources): ItemResolve {
  const itemClass = resolveClass(item, sources.classes);
  return 'ok' in itemClass ? itemClass : resolveStats(item, itemClass, sources);
}

/** The stat lines of an item whose class is already resolved (AD-40's class-first order). */
export function resolveStats(item: ParsedItem, itemClass: ItemClass, sources: Omit<ResolveSources, 'classes'>): ItemResolve {
  const trackedIds = trackedIdsOf(itemClass, sources.tracked);
  const modifiers: ResolvedModifier[] = [];
  for (const modifier of item.modifiers) {
    const lines: ResolvedLine[] = [];
    for (const line of modifier.lines) {
      const resolved = resolveLine(line, sources.stats, trackedIds);
      if ('ok' in resolved) {
        return resolved;
      }
      lines.push(resolved);
    }
    modifiers.push({ slot: modifier.slot, name: modifier.name, tier: modifier.tier, lines });
  }
  return { ok: true, item: { item, itemClass, modifiers } };
}
