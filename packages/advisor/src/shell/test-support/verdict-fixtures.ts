import { readFileSync } from 'node:fs';

import { canonicalKey } from '@poe/contracts';
import type { DatasetEntry, PriceState, SettingsLine, StatCatalogue, TrackedEntry } from '@poe/contracts';

import { type LocalData, localDataOf } from '../../domain/local-data.ts';
import { type AdvisorIndices, buildAdvisorIndices } from '../../domain/sell-index.ts';
import type { SettingsLineState } from '../../domain/settings-line-state.ts';
import { validateArtifacts } from '../local-data/artifacts.ts';

// Local Data over the committed extracts and captures, for the Verdict assembly's tests.

function fixture(name: string): string {
  return readFileSync(new URL(`../../../fixtures/${name}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
}

const json = (name: string): Record<string, unknown> => JSON.parse(fixture(name)) as Record<string, unknown>;

const LEAGUE = 'Forbidden Rites';

export const HYBRID = fixture('magic-body-armour-hybrid.txt');
export const CROSSBOW = fixture('magic-crossbow.txt');
export const BODY_ARMOUR = fixture('magic-body-armour.txt');
export const JEWEL = fixture('magic-jewel.txt');
/** The jewel capture with a prefix instead: `AreaOfEffect` T1 of the Sapphire prefix pool, whose tier needs item level 75. */
export const PREFIX_JEWEL = JEWEL.replace('Sapphire of Success', 'Wide Sapphire').replace(
  '{ Suffix Modifier "of Success" (Tier: 1) — Life }\nRecover 1(1-2)% of maximum Life on Kill',
  '{ Prefix Modifier "Wide" (Tier: 1) — Area }\n5(4-6)% increased Area of Effect',
);
/** The catalogue entry `PREFIX_JEWEL` needs beside `stats.extract.json`. */
export const AREA_OF_EFFECT = { id: 'explicit.stat_280731498', text: '#% increased Area of Effect' };

type Crafted = Extract<TrackedEntry, { readonly kind: 'crafted' }>;

/** A crafted entry that the hybrid capture's rolls satisfy: 25% Armour and Evasion, 22 Life, -46% Poison Duration. */
export function hybridEntry(overrides: Partial<Crafted> = {}): Crafted {
  return {
    kind: 'crafted',
    categoryId: 'armour.chest',
    className: 'Body_Armours_str_dex',
    itemLevelMin: 65,
    prefix: {
      kind: 'hybrid',
      lines: [
        { statId: 'explicit.stat_2451402625', valueMin: 21, valueMax: 26 },
        { statId: 'explicit.stat_3299347043', valueMin: 20, valueMax: 25 },
      ],
    },
    suffix: { kind: 'banded', statId: 'explicit.stat_3301100256', valueMin: -50, valueMax: -46 },
    status: 'active',
    ...overrides,
  };
}

/** A Sapphire entry whose suffix is the jewel capture's Matched Tier, `MaximumLifeOnKillPercent` T1; it passes the cross-file checks. */
export function jewelEntry(overrides: Partial<Crafted> = {}): Crafted {
  return {
    kind: 'crafted',
    categoryId: 'jewel',
    className: 'Sapphire',
    itemLevelMin: 75,
    prefix: { kind: 'banded', statId: 'explicit.stat_280731498', valueMin: 4, valueMax: 6 },
    suffix: { kind: 'banded', statId: 'explicit.stat_2023107756', valueMin: 1, valueMax: 2 },
    status: 'active',
    ...overrides,
  };
}

export function priced(entry: TrackedEntry, priceDivine: number, league = LEAGUE): DatasetEntry {
  const observedAt = '2026-12-06T20:00:00.000Z';
  return {
    entryKey: canonicalKey(entry),
    price: {
      state: 'priced',
      observation: {
        league,
        observedAt,
        priceDivine,
        sampleSize: 10,
        exchangeObservation: { currencyId: 'exalted', rate: 0.0025, source: 'measured', league, asOf: observedAt },
      },
    },
  };
}

export function unpriced(entry: TrackedEntry, price: Exclude<PriceState, { readonly state: 'priced' }>): DatasetEntry {
  return { entryKey: canonicalKey(entry), price };
}

export interface LocalDataParts {
  readonly tracked?: readonly TrackedEntry[];
  readonly dataset?: readonly DatasetEntry[];
  /** Extra `explicit` catalogue entries beside `stats.extract.json`. */
  readonly stats?: readonly { readonly id: string; readonly text: string }[];
  /** Replaces the Weights File's `bases`. */
  readonly bases?: Record<string, unknown>;
  readonly withoutWeights?: boolean;
  /** Replaces `recipes.json`'s recipes. */
  readonly recipes?: readonly unknown[];
  readonly version?: string;
  /** Replaces `config.json`'s league; `dataset.json`'s own `league` stays the extract's. */
  readonly configLeague?: string;
  /** `false` leaves out the reference-league anchor, so the dataset holds only `dataset`. */
  readonly referenceLeague?: boolean;
}

/** A key no test tracks: its price passes AD-40's step 4 and no index reads it. */
const ANCHOR = priced(jewelEntry({ itemLevelMin: 1, suffix: { kind: 'banded', statId: 'explicit.stat_2023107756', valueMin: 99, valueMax: 99 } }), 1);

function datasetEntries({ dataset = [], referenceLeague = true }: LocalDataParts): DatasetEntry[] {
  return referenceLeague ? [...dataset, ANCHOR] : [...dataset];
}

function catalogueWith(extra: LocalDataParts['stats'] = []): StatCatalogue {
  const catalogue = json('stats.extract.json') as unknown as StatCatalogue;
  return {
    ...catalogue,
    result: catalogue.result.map((group) =>
      group.id === 'explicit' ? { ...group, entries: [...group.entries, ...extra.map((entry) => ({ ...entry, type: 'explicit' }))] } : group,
    ),
  };
}

function configWith(file: unknown, league: string | undefined): unknown {
  return league === undefined ? file : { ...(file as object), league };
}

function recipesWith(file: unknown, recipes: LocalDataParts['recipes']): unknown {
  return recipes === undefined ? file : { ...(file as object), recipes };
}

/** Validated through AD-36's schemas, then indexed as a swap would. */
export function localDataWith(parts: LocalDataParts = {}): LocalData<AdvisorIndices> {
  const base = json('local-data.extract.json');
  const weights = json('weights.extract.json');
  const version = parts.version ?? '2026-12-06T21:11:47.998Z';
  const validation = validateArtifacts({
    dataset: { ...(base.dataset as object), generatedAt: version, entries: datasetEntries(parts) },
    tracked: { schemaVersion: '3.0.0', entries: parts.tracked ?? [] },
    config: configWith(base.config, parts.configLeague),
    catalogueStats: { schemaVersion: '1.0.0', ...catalogueWith(parts.stats) },
    recipes: recipesWith(base.recipes, parts.recipes),
    ...(parts.withoutWeights !== true && { weights: { ...weights, bases: parts.bases ?? weights.bases } }),
  });
  if (!validation.ok) {
    throw new Error(`fixture refused: ${validation.path} (${validation.reason})`);
  }
  // An invalid Weights File is dropped, not refused, so a bad `bases` would pass unseen.
  if (parts.withoutWeights !== true && validation.set.weights === undefined) {
    throw new Error('fixture refused: weights.json');
  }
  return localDataOf(validation.set, buildAdvisorIndices, '2026-12-06T22:00:00.000Z');
}

interface RawPools {
  readonly suffix: { readonly entries: readonly { readonly modGroup: string; readonly sourceModifierId: string }[] };
}

/** The extract's Sapphire pools with a second `MaximumLifeOnKillPercent` T1, so the jewel capture matches *several tiers*. */
export function sapphireWithTwinTier(): unknown {
  const sapphire = (json('weights.extract.json').bases as Record<string, Record<string, RawPools>>)['jewel']?.['Sapphire'];
  const matched = sapphire?.suffix.entries.find((tier) => tier.modGroup === 'MaximumLifeOnKillPercent');
  if (sapphire === undefined || matched === undefined) {
    throw new Error("the extract lost the jewel capture's tier");
  }
  const twin = { ...matched, sourceModifierId: `${matched.sourceModifierId}/twin` };
  return { ...sapphire, suffix: { ...sapphire.suffix, entries: [...sapphire.suffix.entries, twin] } };
}

export const EMPTY_POOLS = { prefix: { poolCoverage: 'complete', entries: [] }, suffix: { poolCoverage: 'complete', entries: [] } };

export function present(settings: Partial<SettingsLine> = {}): SettingsLineState {
  return { kind: 'present', settings: { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82, ...settings } };
}
