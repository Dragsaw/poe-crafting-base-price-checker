import { canonicalKey, linesOf, summedInterval, summedStatIds } from '@poe/contracts';
import type { NamedLine, TrackedEntry } from '@poe/contracts';

/** A `{min}` / `{max}` edge as the trade site's filters spell it. */
export interface FilterEdge {
  readonly min?: number;
  readonly max?: number;
}

export interface StatFilter {
  readonly id: string;
  /** A banded stat carries both edges; a valueless stat carries `{}` (OQ-12). */
  readonly value: FilterEdge;
  readonly disabled: false;
}

/** One stat line of an item as rolled: one value, or the two values of a two-number line (GM-18). */
export interface RolledLine {
  readonly statId: string;
  readonly values: readonly [number] | readonly [number, number];
}

/** One stat filter per reference line; a banded edge goes out as declared (AD-16). */
function statFilterOfLine(line: NamedLine): StatFilter {
  return {
    id: line.statId,
    value: 'valueMin' in line ? { min: line.valueMin, max: line.valueMax } : {},
    disabled: false,
  };
}

/** Prefix lines then suffix lines in one `and` group; a summed `statId` is one filter. */
export function statFiltersOf(entry: TrackedEntry): StatFilter[] {
  if (entry.kind === 'raw') {
    return [];
  }
  const summed = summedStatIds(entry);
  const prefix = linesOf(entry.prefix).map((line) => {
    if (!summed.has(line.statId)) {
      return statFilterOfLine(line);
    }
    const sum = summedInterval(entry, line.statId);
    if (sum === undefined) {
      throw new Error(
        `entry ${canonicalKey(entry)} sums statId ${line.statId} with a valueless operand, which the tracked schema refuses; no request was issued`,
      );
    }
    return statFilterOfLine({ statId: line.statId, valueMin: sum.min, valueMax: sum.max });
  });
  const suffix = linesOf(entry.suffix)
    .filter((line) => !summed.has(line.statId))
    .map((line) => statFilterOfLine(line));
  return [...prefix, ...suffix];
}

/** A float sum of decimal rolls can land one ULP past an inclusive edge (INV-12); this is far below the site's precision. */
const EDGE_TOLERANCE = 1e-9;

const valueOf = ({ values }: RolledLine): number => (values.length === 2 ? (values[0] + values[1]) / 2 : values[0]);

function isFilterSatisfied({ id, value: { min, max } }: StatFilter, lines: readonly RolledLine[]): boolean {
  const matching = lines.filter((line) => line.statId === id);
  if (matching.length === 0) {
    return false;
  }
  const sum = matching.reduce((total, line) => total + valueOf(line), 0);
  return (min === undefined || min - EDGE_TOLERANCE <= sum) && (max === undefined || sum <= max + EDGE_TOLERANCE);
}

/** The filters read against an item's explicit rolled lines as the trade site reads them: GM-31, GM-33, inclusive edges (AD-39). */
export function areStatFiltersSatisfied(filters: readonly StatFilter[], lines: readonly RolledLine[]): boolean {
  return filters.every((filter) => isFilterSatisfied(filter, lines));
}
