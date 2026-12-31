import { CatalogueStatsFileSchema, RareJewelTrackedFileSchema } from '@poe/contracts';
import { expect, it } from 'vitest';

import { statTexts } from '../list/combination-text';
import { modifierTexts } from './mode-filters';

/** The live tracked modifiers against the catalogue (pnpm test:data). */
const committed = import.meta.glob<unknown>('../../../../data/{rare-jewels/tracked.json,catalogue/stats.json}', { eager: true, import: 'default' });
const tracked = RareJewelTrackedFileSchema.parse(committed['../../../../data/rare-jewels/tracked.json']);
const texts = modifierTexts(statTexts(CatalogueStatsFileSchema.parse(committed['../../../../data/catalogue/stats.json'])));

it('prints a text of its own for each tracked modifier, with no leading value', () => {
  const statIds = [...new Set(tracked.entries.flatMap((entry) => entry.statIds))];
  expect(statIds.length).toBeGreaterThan(0);
  const printed = statIds.map((statId) => texts.get(statId) ?? '');
  // The search and the eye both ignore case, so two texts that differ only in case count as one.
  expect(new Set(printed.map((text) => text.toLowerCase())).size).toBe(statIds.length);
  expect(printed.filter((text) => !/^[A-Z]/.test(text))).toEqual([]);
});
