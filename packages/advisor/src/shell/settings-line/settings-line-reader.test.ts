import { formatSettingsLine } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { createSettingsLineReader } from './settings-line-reader.ts';
import { FakeSettingsFile } from '../test-support/fake-settings-file.ts';

const PATH = 'C:/Users/player/Documents/My Games/Path of Exile 2/crafting-bases.filter';
const SETTINGS = { threshold: 1.5, recipeId: 'greater', craftingItemLevel: 82 } as const;
const filterWith = (threshold: number): string => `${formatSettingsLine({ ...SETTINGS, threshold })}\nShow\n\tRarity Magic\n\nImport "base.filter"\n`;

describe('the Settings Line reader (E02-REQ-17)', () => {
  it('reads the first line again only when the modification time changed', async () => {
    const file = new FakeSettingsFile();
    file.write(PATH, filterWith(1.5), 100);
    const reader = createSettingsLineReader(file, PATH);
    expect(await reader.read()).toEqual({ kind: 'present', settings: SETTINGS });
    expect(await reader.read()).toEqual({ kind: 'present', settings: SETTINGS });
    expect(file.firstLineReads).toBe(1);
    file.write(PATH, filterWith(3), 200);
    expect(await reader.read()).toEqual({ kind: 'present', settings: { ...SETTINGS, threshold: 3 } });
    expect(file.firstLineReads).toBe(2);
  });

  it.each([
    ['a Show first', 'Show\n\tRarity Magic\n', { kind: 'absent' }],
    ['a v2 line', '# crafting-bases-settings v2 threshold=1 recipe=greater ilvl=82\n', { kind: 'unreadable' }],
  ])('reads a file with %s', async (_label, text, expected) => {
    const file = new FakeSettingsFile();
    file.write(PATH, text, 100);
    expect(await createSettingsLineReader(file, PATH).read()).toEqual(expected);
  });

  it('reads no file as absent', async () => {
    expect(await createSettingsLineReader(new FakeSettingsFile(), PATH).read()).toEqual({ kind: 'absent' });
  });

  it('reads a failed read as unreadable, and does not cache it', async () => {
    const file = new FakeSettingsFile();
    file.write(PATH, filterWith(1.5), 100);
    file.readFailures.push(new Error('EBUSY'));
    const reader = createSettingsLineReader(file, PATH);
    expect(await reader.read()).toEqual({ kind: 'unreadable' });
    expect(await reader.read()).toEqual({ kind: 'present', settings: SETTINGS });
  });

  it('reads a failed stat as unreadable', async () => {
    const file = new FakeSettingsFile();
    file.modifiedAt = () => Promise.reject(new Error('EACCES'));
    expect(await createSettingsLineReader(file, PATH).read()).toEqual({ kind: 'unreadable' });
  });
});
