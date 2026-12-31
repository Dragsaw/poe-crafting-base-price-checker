import { describe, expect, it } from 'vitest';

import { parseEnvelope } from '../envelopes';
import { rareJewelCanonicalKey } from './canonical-key';
import { RARE_JEWELS_TRACKED_SCHEMA_VERSION, RareJewelTrackedEntrySchema, RareJewelTrackedFileSchema } from './tracked-file';
import type { RareJewelArchetype, RareJewelTrackedEntry, RareJewelTrackedFile } from './tracked-file';

const P1 = 'explicit.stat_1';
const P2 = 'explicit.stat_2';
const S1 = 'explicit.stat_3';
const S2 = 'explicit.stat_4';

const archetype = (over: Partial<RareJewelArchetype> = {}): RareJewelArchetype => ({
  id: 'melee',
  name: 'Melee',
  jewelType: 'Ruby',
  summary: 'Knight',
  // Unsorted on purpose: an archetype pool has no order rule.
  prefixStatIds: [P2, P1],
  suffixStatIds: [S2, S1],
  ...over,
});

const entry = (over: Partial<RareJewelTrackedEntry> = {}): RareJewelTrackedEntry => ({
  kind: 'rare-jewel-3mod',
  jewelType: 'Ruby',
  split: '2P+1S',
  statIds: [P1, P2, S1],
  archetypeTags: ['melee'],
  status: 'active',
  ...over,
});

const file = (over: Partial<RareJewelTrackedFile> = {}): RareJewelTrackedFile => ({
  schemaVersion: RARE_JEWELS_TRACKED_SCHEMA_VERSION,
  archetypes: [archetype()],
  entries: [entry()],
  ...over,
});

function messagesOf(data: unknown): string[] {
  const result = RareJewelTrackedFileSchema.safeParse(data);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('RareJewelTrackedEntrySchema', () => {
  it.each(['Ruby', 'Emerald', 'Sapphire'])('accepts the jewel type %s (INV-1)', (jewelType) => {
    expect(RareJewelTrackedEntrySchema.safeParse({ ...entry(), jewelType }).success).toBe(true);
  });

  it.each(['Diamond', 'Time-Lost Ruby'])('refuses the jewel type %s (INV-1)', (jewelType) => {
    expect(RareJewelTrackedEntrySchema.safeParse({ ...entry(), jewelType }).success).toBe(false);
  });

  it('accepts a pruned entry with its reason (INV-19)', () => {
    const pruned = entry({ status: 'pruned', prunedReason: 'mechanic_clash' });
    expect(RareJewelTrackedEntrySchema.parse(pruned)).toEqual(pruned);
  });

  it.each([
    ['an active entry with a reason', { status: 'active', prunedReason: 'x' }, 'prunedReason'],
    ['a pruned entry without a reason', { status: 'pruned' }, 'prunedReason'],
    ['a pruned entry with an empty reason', { status: 'pruned', prunedReason: '' }, 'prunedReason'],
    ['an entry with an empty tag', { archetypeTags: [''] }, 'archetypeTags.0'],
    ['a pinned entry', { status: 'pinned' }, 'status'],
  ])('refuses %s', (_name, over, path) => {
    const result = RareJewelTrackedEntrySchema.safeParse({ ...entry(), ...over });
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual([path]);
  });

  it('refuses an unknown member', () => {
    expect(RareJewelTrackedEntrySchema.safeParse({ ...entry(), note: 'x' }).success).toBe(false);
  });
});

describe('RareJewelTrackedFileSchema', () => {
  it('loads a conforming file unchanged', () => {
    const conforming = file({
      entries: [entry(), entry({ split: '1P+2S', statIds: [P1, S1, S2], status: 'pruned', prunedReason: 'mechanic_clash' })],
    });
    expect(parseEnvelope(RareJewelTrackedFileSchema, conforming, RARE_JEWELS_TRACKED_SCHEMA_VERSION)).toEqual({ ok: true, value: conforming });
  });

  it('refuses a duplicate key and names it, whatever the labels (INV-3)', () => {
    const messages = messagesOf(file({ entries: [entry(), entry({ status: 'pruned', prunedReason: 'x' })] }));
    expect(messages).toEqual([`canonical key ${rareJewelCanonicalKey(entry())} repeats entries.0; a key may appear once in the tracked list`]);
  });

  const emerald = archetype({ id: 'bow', jewelType: 'Emerald' });
  const key = rareJewelCanonicalKey(entry());

  // Each file holds one fault, so one message each also proves that no check reports another's fault.
  it.each<[string, RareJewelTrackedFile, string]>([
    ['an unknown tag', file({ entries: [entry({ archetypeTags: ['melee', 'nobody'] })] }), `entry ${key}: tag nobody names no archetype of this file`],
    [
      'a tag of another jewel type',
      file({ archetypes: [archetype(), emerald], entries: [entry({ archetypeTags: ['bow', 'melee'] })] }),
      `entry ${key}: tag bow is an archetype of Emerald, not of Ruby`,
    ],
    [
      'a stat in both slots of one type, across archetypes',
      file({ archetypes: [archetype(), archetype({ id: 'other', prefixStatIds: [], suffixStatIds: [P1] })] }),
      `statId ${P1} is in a prefix pool and in a suffix pool of Ruby; a stat has one slot in one jewel type`,
    ],
    [
      'a stat outside the pools of one of its tags',
      file({
        archetypes: [archetype(), archetype({ id: 'narrow', prefixStatIds: [P1] })],
        entries: [entry({ archetypeTags: ['melee', 'narrow'] })],
      }),
      `entry ${key}: ${P2} is outside the pools of tag narrow`,
    ],
    [
      'a stat outside every pool',
      file({ archetypes: [archetype({ prefixStatIds: [P1] })] }),
      `entry ${key}: ${P2} is outside the pools of tag melee`,
    ],
    ['a split against the slots', file({ entries: [entry({ split: '1P+2S' })] }), `entry ${key}: split 1P+2S disagrees with the archetype pools, which give 2P+1S`],
    ['unsorted statIds', file({ entries: [entry({ statIds: [P2, P1, S1] })] }), 'statIds is not sorted by code unit'],
    ['a repeated statId', file({ entries: [entry({ statIds: [P1, P1, S1] })] }), 'statIds repeats a value; each may appear once'],
    [
      'unsorted tags',
      file({ archetypes: [archetype(), archetype({ id: 'axe' })], entries: [entry({ archetypeTags: ['melee', 'axe'] })] }),
      'archetypeTags is not sorted by code unit',
    ],
    ['a repeated tag', file({ entries: [entry({ archetypeTags: ['melee', 'melee'] })] }), 'archetypeTags repeats a value; each may appear once'],
    ['no tag', file({ entries: [entry({ archetypeTags: [] })] }), 'archetypeTags is empty; an entry names at least one archetype'],
    ['a repeated archetype id', file({ archetypes: [archetype(), archetype()] }), 'archetype id melee repeats archetypes.0; an id may appear once'],
  ])('refuses %s with its own message', (_name, data, message) => {
    expect(messagesOf(data)).toEqual([message]);
  });

  it.each(['id', 'name'])('refuses an archetype with an empty %s', (field) => {
    const result = RareJewelTrackedFileSchema.safeParse(file({ archetypes: [archetype(), archetype({ id: 'other', [field]: '' })] }));
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual([`archetypes.1.${field}`]);
  });

  it('refuses three prefixes, which no split names (GM-67)', () => {
    const data = file({ archetypes: [archetype({ prefixStatIds: [P1, P2, S1], suffixStatIds: [S2] })] });
    expect(messagesOf(data)).toEqual([`entry ${key}: split 2P+1S disagrees with the archetype pools, which give 3P+0S`]);
  });

  it('accepts one stat as a prefix of one jewel type and a suffix of another', () => {
    expect(messagesOf(file({ archetypes: [archetype(), archetype({ id: 'bow', jewelType: 'Emerald', prefixStatIds: [S1], suffixStatIds: [P1] })] }))).toEqual([]);
  });
});
