import { readdirSync, readFileSync } from 'node:fs';

import { StatCatalogueSchema, TrackedFileSchema, WeightsFileSchema } from '@poe/contracts';
import type { ItemClass, ModifierWeight, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { resolveItem } from './item-resolve.ts';
import type { ItemResolve, ResolvedItem, ResolvedModifier, ResolveSources } from './item-resolve.ts';
import { parseItemText } from './item-text.ts';
import { buildStatIndex } from './stat-index.ts';
import type { StatIndex } from './stat-index.ts';

function fixture(name: string): string {
  return readFileSync(new URL(`../../fixtures/${name}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
}

const stats = buildStatIndex(StatCatalogueSchema.parse(JSON.parse(fixture('stats.extract.json'))));
const tracked = TrackedFileSchema.parse(JSON.parse(fixture('tracked.extract.json'))).entries;
const weights = WeightsFileSchema.parse(JSON.parse(fixture('weights.extract.json')));

/** The 2026-12-06 `weights.json` pairs of these categories, siblings included, so a subset match shows. */
const CLASSES: readonly ItemClass[] = [
  ...['dex', 'dex_int', 'int', 'str', 'str_dex', 'str_dex_int', 'str_int'].map((letters) => ({
    categoryId: 'armour.chest',
    className: `Body_Armours_${letters}`,
  })),
  { categoryId: 'armour.buckler', className: 'Bucklers' },
  ...['Diamond', 'Emerald', 'Ruby', 'Sapphire', 'Time-Lost_Diamond', 'Time-Lost_Emerald', 'Time-Lost_Ruby', 'Time-Lost_Sapphire'].map(
    (className) => ({ categoryId: 'jewel', className }),
  ),
  { categoryId: 'weapon.bow', className: 'Bows' },
  { categoryId: 'weapon.crossbow', className: 'Crossbows' },
];

const SOURCES: ResolveSources = { classes: CLASSES, stats, tracked };

function resolve(text: string, sources: ResolveSources = SOURCES): ItemResolve {
  const parsed = parseItemText(text);
  if (!parsed.ok) {
    throw new Error(`${parsed.reason}: ${parsed.detail}`);
  }
  return resolveItem(parsed.item, sources);
}

function resolved(text: string, sources: ResolveSources = SOURCES): ResolvedItem {
  const result = resolve(text, sources);
  if (!result.ok) {
    throw new Error(`${result.reason}: ${result.detail}`);
  }
  return result.item;
}

/** AD-38's Matched Tier, as a test oracle only: same slot, `T<n>`, the same lines one for one. */
function selectedTiers({ itemClass }: ResolvedItem, modifier: ResolvedModifier): ModifierWeight[] {
  const pool = weights.bases[itemClass.categoryId]?.[itemClass.className]?.[modifier.slot].entries ?? [];
  return pool.filter(
    (entry) =>
      entry.tierLabel === `T${modifier.tier}` &&
      entry.lines.length === modifier.lines.length &&
      entry.lines.every((line, index) => {
        const own = modifier.lines[index];
        return (
          own !== undefined &&
          (line.statId ?? undefined) === own.statId &&
          JSON.stringify(line.ranges) === JSON.stringify(own.values.map((value) => value.range))
        );
      }),
  );
}

const CAPTURES = [
  {
    file: 'magic-body-armour.txt',
    itemClass: { categoryId: 'armour.chest', className: 'Body_Armours_dex_int' },
    baseType: "Hawker's Jacket",
    modifiers: [
      { slot: 'suffix', tier: 5, lines: [{ statId: 'explicit.stat_3325883026', values: [{ value: 14.6, range: [13.1, 18] }] }] },
    ],
  },
  {
    file: 'magic-jewel.txt',
    itemClass: { categoryId: 'jewel', className: 'Sapphire' },
    baseType: 'Sapphire',
    modifiers: [
      { slot: 'suffix', tier: 1, lines: [{ statId: 'explicit.stat_2023107756', values: [{ value: 1, range: [1, 2] }] }] },
    ],
  },
  {
    file: 'magic-crossbow.txt',
    itemClass: { categoryId: 'weapon.crossbow', className: 'Crossbows' },
    baseType: 'Twin Crossbow',
    modifiers: [
      {
        slot: 'prefix',
        tier: 8,
        lines: [
          {
            statId: 'explicit.stat_3336890334',
            values: [
              { value: 3, range: [1, 3] },
              { value: 36, range: [31, 43] },
            ],
          },
        ],
      },
      { slot: 'suffix', tier: 3, lines: [{ statId: 'explicit.stat_821021828', values: [{ value: 3, range: [3, 3] }] }] },
    ],
  },
  {
    file: 'magic-body-armour-hybrid.txt',
    itemClass: { categoryId: 'armour.chest', className: 'Body_Armours_str_dex' },
    baseType: 'Trailblazer Armour',
    modifiers: [
      {
        slot: 'prefix',
        tier: 4,
        lines: [
          { statId: 'explicit.stat_2451402625', values: [{ value: 25, range: [21, 26] }] },
          { statId: 'explicit.stat_3299347043', values: [{ value: 22, range: [20, 25] }] },
        ],
      },
      { slot: 'suffix', tier: 3, lines: [{ statId: 'explicit.stat_3301100256', values: [{ value: -46, range: [-50, -46] }] }] },
    ],
  },
] as const;

describe("the four captures resolve as AD-38's table states", () => {
  it('names every committed capture, so a new one needs an expectation', () => {
    const files = readdirSync(new URL('../../fixtures/', import.meta.url)).filter((file) => file.endsWith('.txt'));
    expect(new Set(files)).toEqual(new Set(CAPTURES.map((capture) => capture.file)));
  });

  it.each(CAPTURES)('$file', (expected) => {
    const item = resolved(fixture(expected.file));
    expect(item.itemClass).toEqual(expected.itemClass);
    expect(item.item.baseType).toBe(expected.baseType);
    expect(
      item.modifiers.map(({ slot, tier, lines }) => ({
        slot,
        tier,
        lines: lines.map(({ statId, values }) => ({ statId, values })),
      })),
    ).toEqual(expected.modifiers);
  });

  it.each(CAPTURES)('$file: each modifier selects exactly one tier of the weights extract', (expected) => {
    const item = resolved(fixture(expected.file));
    for (const modifier of item.modifiers) {
      expect(selectedTiers(item, modifier)).toHaveLength(1);
    }
  });

  it.each(CAPTURES)('$file resolves the same with LF and with CRLF', (expected) => {
    const lf = fixture(expected.file);
    expect(resolve(lf.replaceAll('\n', '\r\n'))).toEqual(resolve(lf));
  });
});

/** A str/dex body armour with one prefix holding the given lines. */
function armourEvasionChest(...lines: string[]): string {
  return [
    'Item Class: Body Armours',
    'Rarity: Magic',
    "Brute's Trailblazer Armour",
    '--------',
    'Armour: 311',
    'Evasion Rating: 283',
    '--------',
    'Item Level: 65',
    '--------',
    '{ Prefix Modifier "Brute\'s" (Tier: 4) — Life }',
    ...lines,
    '',
  ].join('\n');
}

function onlyLine(item: ResolvedItem) {
  return item.modifiers[0]?.lines[0];
}

describe('stat lines', () => {
  it('keeps the positive value of a text the catalogue itself writes as reduced', () => {
    const line = onlyLine(resolved(armourEvasionChest('46(46-50)% reduced Ignite Duration on you')));
    expect(line).toMatchObject({ statId: 'explicit.stat_986397080', values: [{ value: 46, range: [46, 50] }] });
  });

  it('orders the range of a reduced line printed ascending after negating it', () => {
    const line = onlyLine(resolved(armourEvasionChest('46(46-50)% reduced Poison Duration on you')));
    expect(line).toMatchObject({ statId: 'explicit.stat_3301100256', values: [{ value: -46, range: [-50, -46] }] });
  });

  it('reads a +# catalogue text', () => {
    const line = onlyLine(resolved(armourEvasionChest('+5 to Spirit per Socket filled')));
    expect(line).toMatchObject({ statId: 'explicit.stat_4163415912', values: [{ value: 5, range: [5, 5] }] });
  });

  it('reads a catalogue text whose number is literal, with no value', () => {
    const line = onlyLine(resolved(armourEvasionChest('+100% of Armour also applies to Lightning Damage')));
    expect(line).toMatchObject({ statId: 'explicit.stat_2134207902', values: [] });
  });

  it.each([
    ['a text no candidate matches', 'Gain 5 Spirit forever'],
    ['the first line of a two-line catalogue text', 'Increases and Reductions to'],
    ['a reduced text with no increased twin', '10(10-20)% reduced Nonsense Duration'],
  ])('fails %s with stat-unknown', (_label, line) => {
    expect(resolve(armourEvasionChest(line))).toMatchObject({ ok: false, reason: 'stat-unknown' });
  });

  it('fails a line whose candidates hit two distinct texts with stat-ambiguous', () => {
    const index: StatIndex = new Map([
      ['# to Spirit', ['explicit.stat_a']],
      ['+# to Spirit', ['explicit.stat_b']],
    ]);
    expect(resolve(armourEvasionChest('+48(47-50) to Spirit'), { ...SOURCES, stats: index })).toMatchObject({
      ok: false,
      reason: 'stat-ambiguous',
    });
  });

  it('reads only the explicit group of the catalogue', () => {
    expect(stats.get('Loads an additional bolt')).toEqual(['explicit.stat_1967051901']);
    expect(stats.get('# to maximum Life')).toEqual(['explicit.stat_3299347043']);
  });
});

describe('a text two stat ids share (# to Spirit)', () => {
  const spirit = armourEvasionChest('+48(47-50) to Spirit');
  const otherSpirit: TrackedEntry = {
    kind: 'crafted',
    categoryId: 'armour.chest',
    className: 'Body_Armours_str_dex',
    itemLevelMin: 81,
    prefix: { kind: 'banded', statId: 'explicit.stat_2704225257', valueMin: 47, valueMax: 50 },
    suffix: { kind: 'banded', statId: 'explicit.stat_2923486259', valueMin: 24, valueMax: 27 },
    status: 'active',
  };

  it('keeps the id a tracked entry of the class names', () => {
    expect(onlyLine(resolved(spirit))).toMatchObject({
      statId: 'explicit.stat_3981240776',
      statIds: ['explicit.stat_3981240776', 'explicit.stat_2704225257'],
      values: [{ value: 48, range: [47, 50] }],
    });
  });

  it('fails when tracked entries of the class name both ids', () => {
    expect(resolve(spirit, { ...SOURCES, tracked: [...tracked, otherSpirit] })).toMatchObject({
      ok: false,
      reason: 'stat-ambiguous',
    });
  });

  it('leaves the id undefined when no tracked entry of the class names either', () => {
    expect(onlyLine(resolved(spirit, { ...SOURCES, tracked: [] }))).toMatchObject({ statId: undefined, statIds: ['explicit.stat_3981240776', 'explicit.stat_2704225257'] });
  });

  it('reads the ids a hybrid tracked reference names in its lines', () => {
    const hybrid: TrackedEntry = {
      ...otherSpirit,
      prefix: {
        kind: 'hybrid',
        lines: [
          { statId: 'explicit.stat_3299347043', valueMin: 20, valueMax: 25 },
          { statId: 'explicit.stat_3981240776', valueMin: 47, valueMax: 50 },
        ],
      },
    };
    expect(onlyLine(resolved(spirit, { ...SOURCES, tracked: [hybrid] }))).toMatchObject({
      statId: 'explicit.stat_3981240776',
    });
  });

  it('ignores tracked entries of another class', () => {
    const elsewhere = { ...otherSpirit, className: 'Body_Armours_str' };
    expect(onlyLine(resolved(spirit, { ...SOURCES, tracked: [elsewhere] }))).toMatchObject({ statId: undefined, statIds: ['explicit.stat_3981240776', 'explicit.stat_2704225257'] });
  });
});

describe('the item class', () => {
  const hybrid = fixture('magic-body-armour-hybrid.txt');

  it('needs the exact letter set, not a subset', () => {
    const classes = CLASSES.filter((pair) => pair.className !== 'Body_Armours_str_dex');
    expect(resolve(hybrid, { ...SOURCES, classes })).toMatchObject({ ok: false, reason: 'class-unmatched' });
  });

  it('fails when two pairs match', () => {
    const classes = [...CLASSES, { categoryId: 'armour.other', className: 'Body_Armours_str_dex' }];
    expect(resolve(hybrid, { ...SOURCES, classes })).toMatchObject({ ok: false, reason: 'class-ambiguous' });
  });

  it('counts a pair the list repeats once', () => {
    const classes = [...CLASSES, ...CLASSES];
    expect(resolved(hybrid, { ...SOURCES, classes }).itemClass).toEqual({
      categoryId: 'armour.chest',
      className: 'Body_Armours_str_dex',
    });
  });

  it('fails an Item Class no pair names', () => {
    const gloves = hybrid.replace('Item Class: Body Armours', 'Item Class: Gloves');
    expect(resolve(gloves)).toMatchObject({ ok: false, reason: 'class-unmatched' });
  });

  it('reads a plain armour class that shows defences by its family', () => {
    const buckler = armourEvasionChest('+48(47-50) to Spirit').replace('Item Class: Body Armours', 'Item Class: Bucklers');
    expect(resolved(buckler).itemClass).toEqual({ categoryId: 'armour.buckler', className: 'Bucklers' });
  });

  it('reads a jewel by its base type only in an all-plain category', () => {
    const jewel = fixture('magic-jewel.txt');
    const classes = [...CLASSES, { categoryId: 'armour.chest', className: 'Sapphire' }];
    expect(resolved(jewel, { ...SOURCES, classes }).itemClass).toEqual({ categoryId: 'jewel', className: 'Sapphire' });
  });
});

it('resolves an unidentified item to its class with no modifiers', () => {
  const text = 'Item Class: Jewels\nRarity: Magic\nRuby\n--------\nItem Level: 80\n--------\nUnidentified\n';
  expect(resolved(text)).toMatchObject({ itemClass: { categoryId: 'jewel', className: 'Ruby' }, modifiers: [] });
});
