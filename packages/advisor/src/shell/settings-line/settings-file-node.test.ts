import { readFile, stat, utimes, writeFile } from 'node:fs/promises';
import nodePath from 'node:path';

import { formatSettingsLine } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { createSettingsFileNode } from './settings-file-node.ts';
import { useTemporaryDirectories } from '../test-support/temporary-directory.ts';

const freshDirectory = useTemporaryDirectories('advisor-settings-file-');
const FIXTURE = nodePath.join(import.meta.dirname, '..', '..', '..', 'fixtures', 'crafting-bases.filter');
const FIXTURE_SETTINGS = { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 } as const;

describe('the fixture Pick-up Filter', () => {
  it('opens with a Settings Line the codec formatted, and keeps the Import last (AD-37)', async () => {
    const text = await readFile(FIXTURE, 'utf8');
    const lines = text.split(/\r?\n/);
    expect(lines[0]).toBe(formatSettingsLine(FIXTURE_SETTINGS));
    expect(lines.findLast((line) => line !== '')).toMatch(/^Import "/);
  });

  it('reads back through the adapter (CRLF or LF)', async () => {
    const line = await createSettingsFileNode().readFirstLine(FIXTURE);
    expect(line?.replace(/\r$/, '')).toBe(formatSettingsLine(FIXTURE_SETTINGS));
  });
});

describe('the read-only filter file adapter (INV-5)', () => {
  it('answers undefined for a file that does not exist', async () => {
    const path = nodePath.join(await freshDirectory(), 'crafting-bases.filter');
    const file = createSettingsFileNode();
    expect(await file.modifiedAt(path)).toBeUndefined();
    expect(await file.readFirstLine(path)).toBeUndefined();
  });

  it('reads the first line only, without a byte order mark', async () => {
    const path = nodePath.join(await freshDirectory(), 'crafting-bases.filter');
    await writeFile(path, '\u{FEFF}first\r\nShow\n\tRarity Magic\n', 'utf8');
    expect(await createSettingsFileNode().readFirstLine(path)).toBe('first\r');
  });

  it('reads an empty file as an empty line', async () => {
    const path = nodePath.join(await freshDirectory(), 'crafting-bases.filter');
    await writeFile(path, '', 'utf8');
    expect(await createSettingsFileNode().readFirstLine(path)).toBe('');
  });

  it('gives the modification time, which moves with a resave', async () => {
    const path = nodePath.join(await freshDirectory(), 'crafting-bases.filter');
    await writeFile(path, 'Show\n', 'utf8');
    const later = new Date('2026-12-07T10:00:00.000Z');
    await utimes(path, later, later);
    expect(await createSettingsFileNode().modifiedAt(path)).toBe(later.getTime());
    const stats = await stat(path);
    expect(stats.mtimeMs).toBe(later.getTime());
  });

  it('rejects a read error other than not-found', async () => {
    const directory = await freshDirectory();
    await expect(createSettingsFileNode().readFirstLine(directory)).rejects.toThrow();
  });
});
