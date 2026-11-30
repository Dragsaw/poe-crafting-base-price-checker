import {
  compareCanonicalKeys,
  type CraftedRankedRow,
  type CraftedTrackedEntry,
  type CurationStatus,
  type DatasetEntry,
  type PriceTrust,
  type TrackedEntry,
} from '@poe/contracts';
import { classKeyOf, isJewelCategory, type CraftingItemLevel, type Ranking, type UnrankedEntry } from '@poe/core';

import { formatDivine, LOSS_BELOW_PRINTABLE, MINUS } from '../shared/money';
import { FIRST_VISIT_CRAFTING_ITEM_LEVEL } from '../shared/product';
import { classLines, type CraftedCombination, type NotCountedCombination, type PrunedCombination } from './expansion/class-lines';
import type { AffixPart, StatTexts } from './combination-text';
import { unitLabel } from './format';
import type { ActiveRanking } from './active-ranking';
import { isHonestEmpty } from './list-statement';
import { notCountedWords } from './row/trust-words';

export type { CraftedCombination, NotCountedCombination, PrunedCombination } from './expansion/class-lines';

/** Ranks 1–5, 6–10, 11 onward, by position only, never by kind (UX-DR11); state 35: per branch. */
export type Tier = 1 | 2 | 3;

/** What an EV cell holds: a figure at 2dp, dimmed when negative (state 21), or a missing figure beside its mark. */
export type ExpectedValueCell =
  | { readonly kind: 'figure'; readonly text: string; readonly negative: boolean }
  | { readonly kind: 'missing' };

const MISSING: ExpectedValueCell = { kind: 'missing' };

/** A pending or broken row's EV cell is `—` beside its mark (EXPERIENCE.md *Missing figures*; states 18, 41). */
function hasNoFigure(trust: PriceTrust): boolean {
  return trust.verdict === 'pending' || trust.verdict === 'broken';
}

/**
 * The dim rides the printed minus sign or `< 0.00`, never tone alone (EXPERIENCE.md Accessibility Floor, NFR-10),
 * or a jewel's exact `0.00` with nothing cleared (`isNothingCleared`; state 21, memlog 294).
 */
function figure(expectedValue: number, isNothingCleared = false): ExpectedValueCell {
  const text = formatDivine(expectedValue);
  return { kind: 'figure', text, negative: isNothingCleared || text.startsWith(MINUS) || text === LOSS_BELOW_PRINTABLE };
}

/** One Raw Base row as the view prints it. Nothing here is a ranking term: `core` ordered it. */
export interface DisplayRow {
  readonly key: string;
  /** The rank numeral, or `undefined` for an unpriced trailing row, which holds no rank. */
  readonly numeral: number | undefined;
  readonly tier: Tier;
  readonly unit: 'raw';
  /** A Base Type's id, verbatim. */
  readonly label: string;
  readonly itemLevel: number;
  readonly ev: ExpectedValueCell;
  /** `core`'s verdict on the row's one entry; `web` derives none (AD-17). */
  readonly trust: PriceTrust;
  /** The Curation Status. `pinned` leads the expansion line; the trade-link test refuses `pruned`. */
  readonly status: CurationStatus;
  /** The ranked observation's price; `undefined` on an unpriced row, whose line prints `—`. */
  readonly price: number | undefined;
  /** The row's dataset entry, joined by `entryKey`, for its stored search. `undefined` when never synced. */
  readonly entry: DatasetEntry | undefined;
}

/** One crafted row, keyed by class key so its panel survives a recipe switch (state 34, AD-10). */
export interface ClassDisplayRow {
  readonly key: string;
  /** The rank numeral, or `undefined` in state 35, where no numeral spans the two branches, and in state 43. */
  readonly numeral: number | undefined;
  readonly tier: Tier;
  readonly unit: 'class';
  /** The `className` with each underscore a space (AD-5). */
  readonly label: string;
  readonly itemLevel: number;
  /** The EV at 2dp — negative is a real figure — or missing when the recipe is uncostable. */
  readonly ev: ExpectedValueCell;
  /** A jewel subtracts no Craft Cost (FR-26); its context line says so. */
  readonly isJewel: boolean;
  /** `core`'s first matching crafted rule (AD-17). */
  readonly trust: PriceTrust;
  /** `core`'s label of the pair, unset on a recipeless class. Only `uniform-prior` prints ≈ (FR-11). */
  readonly provenance?: CraftedRankedRow['provenance'];
  /** The first three of `core`'s summands, in its order, as Combination text; fewer leave blank. */
  readonly chase: readonly (readonly AffixPart[])[];
  /** The expansion lines in `core`'s order: `summands`, then `combinations`. */
  readonly combinations: readonly CraftedCombination[];
  /** The class's pruned entries, by canonical key, behind `+ N pruned` (FR-15). */
  readonly pruned: readonly PrunedCombination[];
  /** The entries that do not count at the level, in `core`'s order, behind `+ N not counted` (FR-38; state 49). */
  readonly notCounted: readonly NotCountedCombination[];
}

/**
 * What a crafted row needs beyond `core`'s row: the tracked list, pruned entries included, the catalogue's stat
 * texts, and the level and recipe word a not-counted reason names. `recipeWord` is unset with no active recipe.
 */
export interface CraftedContext {
  readonly tracked: readonly TrackedEntry[];
  readonly stats: StatTexts;
  readonly itemLevel: CraftingItemLevel;
  readonly recipeWord: string | undefined;
}

/** The chase column holds at most three cells; `chaseCellCount` picks three or two (DESIGN.md *The chase column*). */
export const CHASE_CELLS = 3;

/** Any row of the list. */
export type ListRow = DisplayRow | ClassDisplayRow;

/** ≈ qualifies a printed figure, so a `—` cell carries none (state 12). */
export function hasEstimate(row: ListRow): boolean {
  return row.unit === 'class' && row.provenance === 'uniform-prior' && row.ev.kind === 'figure';
}

/** The list's rows in branches: one branch, or in state 35 the raw branch then the crafted branch. */
export type ListBranches = readonly (readonly ListRow[])[];

export function tierOf(position: number): Tier {
  if (position <= 5) {
    return 1;
  }
  return position <= 10 ? 2 : 3;
}

/** It names no recipe, so `craftedDetail` throws on a not-counted combination. */
const NO_CRAFTED_CONTEXT: CraftedContext = { tracked: [], stats: new Map(), itemLevel: FIRST_VISIT_CRAFTING_ITEM_LEVEL, recipeWord: undefined };

/** Every crafted entry, pruned included, grouped by its class key (`classKeyOf`). */
function trackedByClass(tracked: readonly TrackedEntry[]): ReadonlyMap<string, readonly CraftedTrackedEntry[]> {
  const classes = new Map<string, CraftedTrackedEntry[]>();
  for (const entry of tracked) {
    if (entry.kind !== 'crafted') {
      continue;
    }
    const key = classKeyOf(entry.categoryId, entry.className);
    classes.set(key, [...(classes.get(key) ?? []), entry]);
  }
  return classes;
}

/** `web` reorders nothing: `core`'s summands, then its combinations, then the pruned entries by key. */
function craftedDetail(
  row: CraftedRankedRow,
  { entries, byKey, crafted: { stats, itemLevel, recipeWord } }: ClassLineSource,
): Pick<ClassDisplayRow, 'chase' | 'combinations' | 'pruned' | 'notCounted'> {
  const { text, line, notCountedLine, pruned } = classLines({ entries, byKey, stats });
  return {
    chase: row.summands.slice(0, CHASE_CELLS).map((summand) => text(summand.entryKey)),
    combinations: [
      ...row.summands.flatMap(({ entryKey, trust, priceDivine, probability, contribution }) =>
        line(entryKey, { trust, price: priceDivine, isBelowThreshold: false, odds: { probability, contribution, grossPayout: row.grossPayout } }),
      ),
      ...row.combinations.flatMap(({ entryKey, trust, priceDivine, notCounted }) =>
        notCounted === undefined ? line(entryKey, { trust, price: priceDivine, isBelowThreshold: priceDivine !== undefined, odds: undefined }) : [],
      ),
    ],
    pruned,
    notCounted: row.combinations.flatMap(({ entryKey, notCounted }) => {
      if (notCounted === undefined) {
        return [];
      }
      if (recipeWord === undefined) {
        throw new Error(`crafted row ${row.classKey} ranks under no active recipe`);
      }
      return notCountedLine(entryKey, notCountedWords({ recipeWord, itemLevel }));
    }),
  };
}

interface ClassLineSource {
  readonly entries: readonly CraftedTrackedEntry[];
  readonly byKey: ReadonlyMap<string, DatasetEntry>;
  readonly crafted: CraftedContext;
}

/** State 43: a recipeless class, unnumbered, `—` beside its mark, its lines in `core`'s order. */
function recipelessRows(ranking: Ranking, byKey: ReadonlyMap<string, DatasetEntry>, crafted: CraftedContext): ClassDisplayRow[] {
  const classes = trackedByClass(crafted.tracked);
  return ranking.recipeless.map((item) => {
    const { line, pruned } = classLines({ entries: classes.get(item.classKey) ?? [], byKey, stats: crafted.stats });
    return {
      key: item.classKey,
      numeral: undefined,
      tier: 3,
      unit: 'class',
      label: unitLabel(item.className),
      itemLevel: item.itemLevelMin,
      ev: MISSING,
      isJewel: isJewelCategory(item.categoryId),
      trust: item.trust,
      chase: [],
      combinations: item.combinations.flatMap(({ entryKey, trust, priceDivine }) =>
        line(entryKey, { trust, price: priceDivine, isBelowThreshold: false, odds: undefined }),
      ),
      pruned,
      notCounted: [],
    };
  });
}

function classRow(
  row: CraftedRankedRow,
  position: Pick<ClassDisplayRow, 'numeral' | 'tier'>,
  source: ClassLineSource,
): ClassDisplayRow {
  return {
    key: row.classKey,
    ...position,
    unit: 'class',
    label: unitLabel(row.className),
    itemLevel: row.itemLevelMin,
    ev: row.ev === null || hasNoFigure(row.trust) ? MISSING : figure(row.ev, row.summands.length === 0),
    isJewel: isJewelCategory(row.categoryId),
    trust: row.trust,
    provenance: row.provenance,
    ...craftedDetail(row, source),
  };
}

function rankedRows(
  ranking: Ranking,
  byKey: ReadonlyMap<string, DatasetEntry>,
  crafted: CraftedContext,
  isNumbered: boolean,
): ListRow[] {
  const classes = trackedByClass(crafted.tracked);
  return ranking.ordering.map((row, index): ListRow => {
    const position = { numeral: isNumbered ? index + 1 : undefined, tier: tierOf(index + 1) };
    if (row.kind === 'crafted') {
      return classRow(row, position, { entries: classes.get(row.classKey) ?? [], byKey, crafted });
    }
    return {
      key: row.entryKey,
      ...position,
      unit: 'raw',
      label: row.baseTypeId,
      itemLevel: row.itemLevelMin,
      ev: figure(row.ev),
      trust: row.trust,
      status: row.status,
      price: row.observation.priceDivine,
      entry: byKey.get(row.entryKey),
    };
  });
}

function unpricedRow(byKey: ReadonlyMap<string, DatasetEntry>, entry: UnrankedEntry): DisplayRow {
  return {
    key: entry.entryKey,
    numeral: undefined,
    tier: 3,
    unit: 'raw',
    label: entry.entry.baseTypeId,
    itemLevel: entry.entry.itemLevelMin,
    ev: MISSING,
    trust: entry.trust,
    status: entry.entry.status,
    price: undefined,
    entry: byKey.get(entry.entryKey),
  };
}

/** States 18 and 41: pending classes, pending Raw Bases, broken classes, broken Raw Bases; each block in `core`'s order. */
function trailingRows(ranking: Ranking, byKey: ReadonlyMap<string, DatasetEntry>, crafted: CraftedContext): ListRow[] {
  const classes = trackedByClass(crafted.tracked);
  const classRows = ranking.unpricedCrafted.map((row) =>
    classRow(row, { numeral: undefined, tier: 3 }, { entries: classes.get(row.classKey) ?? [], byKey, crafted }),
  );
  const raw = (entries: readonly UnrankedEntry[]): DisplayRow[] => entries.map((entry) => unpricedRow(byKey, entry));
  return [
    ...classRows.filter((row) => row.trust.verdict === 'pending'),
    ...raw([...ranking.noListings, ...ranking.notYetSynced]),
    ...classRows.filter((row) => row.trust.verdict === 'broken'),
    ...raw(ranking.unresolvable),
  ];
}

/** `core`'s `ordering`, unpriced classes and Raw Bases (FR-1, FR-24), then recipeless classes (state 43); `belowThreshold` out. */
export function toDisplayRows(
  ranking: Ranking,
  dataset: readonly DatasetEntry[],
  {
    numbered = true,
    honestEmpty = isHonestEmpty(ranking),
    crafted = NO_CRAFTED_CONTEXT,
  }: { readonly numbered?: boolean; readonly honestEmpty?: boolean; readonly crafted?: CraftedContext } = {},
): ListRow[] {
  const byKey = new Map(dataset.map((entry) => [entry.entryKey, entry]));
  const ranked = rankedRows(ranking, byKey, crafted, numbered);
  const trailing = [...trailingRows(ranking, byKey, crafted), ...recipelessRows(ranking, byKey, crafted)];

  // State 23 prints "In canonical order": one sequence across the crafted rows, every
  // unpriced group and the recipeless classes, by key (a class key or a canonical key), with no numeral and every EV `—`.
  return honestEmpty
    ? [...ranked, ...trailing]
        .map((row): ListRow => ({ ...row, numeral: undefined, tier: 3, ev: MISSING }))
        .toSorted((left, right) => compareCanonicalKeys(left.key, right.key))
    : [...ranked, ...trailing];
}

/** One branch in every state but 35, where an uncostable recipe gives raw then crafted. */
export function toListBranches(active: ActiveRanking, dataset: readonly DatasetEntry[], crafted: CraftedContext): ListBranches {
  if (!active.split) {
    return [toDisplayRows(active, dataset, { crafted })];
  }
  const rawOnly = { ...active, ordering: active.ordering.filter((row) => row.kind === 'raw'), unpricedCrafted: [] };
  const craftedOnly = {
    ...active,
    ordering: active.ordering.filter((row) => row.kind === 'crafted'),
    noListings: [],
    notYetSynced: [],
    unresolvable: [],
  };
  return [
    toDisplayRows(rawOnly, dataset, { numbered: false, honestEmpty: false, crafted }),
    toDisplayRows(craftedOnly, dataset, { numbered: false, honestEmpty: false, crafted }),
  ];
}
