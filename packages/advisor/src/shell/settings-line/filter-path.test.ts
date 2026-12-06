import { writeFile } from 'node:fs/promises';
import nodePath from 'node:path';

import { expect, it } from 'vitest';

import { ADVISOR_SETTINGS_FILE } from '../app-identity.ts';
import { resolveFilterPath } from './filter-path.ts';
import { useTemporaryDirectories } from '../test-support/temporary-directory.ts';

const freshDirectory = useTemporaryDirectories('advisor-filter-path-');
const DOCUMENTS = 'C:/Users/player/Documents';
const STANDARD = nodePath.join(DOCUMENTS, 'My Games', 'Path of Exile 2', 'crafting-bases.filter');

it('takes the filterPath override from the Advisor settings file (A-3)', async () => {
  const userData = await freshDirectory();
  await writeFile(nodePath.join(userData, ADVISOR_SETTINGS_FILE), JSON.stringify({ filterPath: 'D:/PoE2/crafting-bases.filter' }), 'utf8');
  expect(await resolveFilterPath(DOCUMENTS, userData)).toBe('D:/PoE2/crafting-bases.filter');
});

it('takes the file under the Documents folder with no settings file (AD-37, GM-47)', async () => {
  expect(await resolveFilterPath(DOCUMENTS, await freshDirectory())).toBe(STANDARD);
});

it.each([
  ['not JSON', '{filterPath:'],
  ['no filterPath', '{"other":1}'],
  ['an empty filterPath', '{"filterPath":""}'],
])('takes the Documents file when the settings file is %s', async (_label, text) => {
  const userData = await freshDirectory();
  await writeFile(nodePath.join(userData, ADVISOR_SETTINGS_FILE), text, 'utf8');
  expect(await resolveFilterPath(DOCUMENTS, userData)).toBe(STANDARD);
});
