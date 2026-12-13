import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';

import type { CraftedTrackedEntry, ModifierReference, TrackedEntry, TrackedFile } from '@poe/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { REPO_ROOT } from './lookup';
import { EVASION, LIFE, MELEE, SPELL, SPIRIT, WEIGHTS } from './lookup.test-support';
import { runOrphans } from './orphans';
import { findOrphans, type TradeIds } from './orphans-entries';

const FROZEN = nodePath.join(REPO_ROOT, 'test', 'fixtures', 'frozen-data');

const TRADE: TradeIds = { statIds: new Set([SPIRIT, LIFE, MELEE, SPELL, EVASION]), baseTypeIds: new Set(['Gold Amulet']) };

function banded(statId: string): ModifierReference {
  return { kind: 'banded', statId, valueMin: 1, valueMax: 99, acceptedTier: 'T1' };
}

function amulet(prefix: ModifierReference, suffix: ModifierReference, extra: Partial<CraftedTrackedEntry> = {}): CraftedTrackedEntry {
  return { kind: 'crafted', categoryId: 'accessory.amulet', className: 'Amulets', itemLevelMin: 60, prefix, suffix, status: 'active', ...extra };
}

function file(...entries: TrackedEntry[]): TrackedFile {
  return { schemaVersion: '3.0.0', entries };
}

describe('findOrphans', () => {
  it('passes an entry whose class, stats and slots all exist', () => {
    expect(findOrphans(file(amulet(banded(SPIRIT), banded(MELEE))), WEIGHTS, TRADE)).toEqual({ ok: true, checked: 1, skippedPruned: 0, orphans: [] });
  });

  it('names a stat that the slot pool lacks, and one that rolls only in the other slot', () => {
    const report = findOrphans(file(amulet(banded(EVASION), banded(LIFE))), WEIGHTS, TRADE);

    expect(report.ok).toBe(false);
    expect(report.orphans).toEqual([
      { index: 0, className: 'Amulets', reason: 'stat-absent-in-slot', slot: 'prefix', statId: EVASION },
      { index: 0, className: 'Amulets', reason: 'stat-in-other-slot', slot: 'suffix', statId: LIFE },
    ]);
  });

  it('names a hybrid whose lines exist but no tier rolls them together', () => {
    const hybrid: ModifierReference = {
      kind: 'hybrid',
      lines: [
        { statId: SPIRIT, valueMin: 1, valueMax: 2 },
        { statId: LIFE, valueMin: 1, valueMax: 2 },
      ],
      acceptedTier: 'T1',
    };

    expect(findOrphans(file(amulet(hybrid, banded(MELEE))), WEIGHTS, TRADE).orphans).toEqual([
      { index: 0, className: 'Amulets', reason: 'hybrid-family-absent', slot: 'prefix', statId: `${LIFE}+${SPIRIT}` },
    ]);
  });

  it('names a class absent from the weights file, a stat absent on trade, and a base absent on trade', () => {
    const shield: CraftedTrackedEntry = { ...amulet(banded(SPIRIT), banded(MELEE)), categoryId: 'armour.shield', className: 'Shields_str' };
    const raw: TrackedEntry = { kind: 'raw', baseTypeId: 'Golden Targe', categoryId: 'armour.shield', className: 'Shields_str', itemLevelMin: 82, status: 'active' };
    const trade: TradeIds = { ...TRADE, statIds: new Set([LIFE, MELEE]) };

    expect(findOrphans(file(shield, amulet(banded(SPIRIT), banded(MELEE)), raw), WEIGHTS, trade).orphans).toEqual([
      { index: 0, className: 'Shields_str', reason: 'class-absent' },
      { index: 1, className: 'Amulets', reason: 'stat-absent-on-trade', slot: 'prefix', statId: SPIRIT },
      { index: 2, className: 'Shields_str', reason: 'base-absent-on-trade', baseTypeId: 'Golden Targe' },
    ]);
  });

  it('skips a pruned tombstone, which never syncs', () => {
    const tombstone = amulet(banded(EVASION), banded(MELEE), { status: 'pruned', prunedReason: 'gone in 1.0' });

    expect(findOrphans(file(tombstone), WEIGHTS, TRADE)).toEqual({ ok: true, checked: 0, skippedPruned: 1, orphans: [] });
  });
});

describe('pnpm tracked:orphans', () => {
  let root = '';

  beforeEach(() => {
    root = mkdtempSync(nodePath.join(tmpdir(), 'tracked-orphans-'));
    mkdirSync(nodePath.join(root, 'data', 'catalogue'), { recursive: true });
    for (const name of ['tracked.json', 'weights.json', 'catalogue/stats.json', 'catalogue/items.json']) {
      cpSync(nodePath.join(FROZEN, name), nodePath.join(root, 'data', name));
    }
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('is reachable at the script name', () => {
    const manifest = JSON.parse(readFileSync(nodePath.join(REPO_ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };

    expect(manifest.scripts['tracked:orphans']).toBe('node .claude/skills/tracked-json/scripts/orphans.ts');
  });

  it('finds no orphan in the frozen data set, whose weights and catalogue come from its own commit', () => {
    expect(runOrphans(root)).toMatchObject({ ok: true, orphans: [] });
  });

  it('names the entry whose prefix rolls only as a suffix', () => {
    const trackedPath = nodePath.join(root, 'data', 'tracked.json');
    const tracked = JSON.parse(readFileSync(trackedPath, 'utf8')) as TrackedFile;
    const index = tracked.entries.findIndex((entry) => entry.kind === 'crafted' && entry.className === 'Amulets' && entry.status !== 'pruned');
    const target = tracked.entries[index] as CraftedTrackedEntry;
    const suffixOnly = 'explicit.stat_124131830';
    const entries = tracked.entries.with(index, { ...target, prefix: banded(suffixOnly) });
    writeFileSync(trackedPath, `${JSON.stringify({ ...tracked, entries })}\n`, 'utf8');

    const report = runOrphans(root);

    expect(report.ok).toBe(false);
    expect(report.orphans).toContainEqual({ index, className: 'Amulets', reason: 'stat-in-other-slot', slot: 'prefix', statId: suffixOnly });
  });
});
