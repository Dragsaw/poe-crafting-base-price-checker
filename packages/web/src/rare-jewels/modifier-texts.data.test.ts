import { CatalogueStatsFileSchema, RareJewelTrackedFileSchema } from '@poe/contracts';
import { expect, it } from 'vitest';

import { statTexts } from '../list/combination-text';
import { modifierTexts } from './mode-filters';

/** The live tracked modifiers against the catalogue (pnpm test:data). */
const committed = import.meta.glob<unknown>('../../../../data/{rare-jewels/tracked.json,catalogue/stats.json}', { eager: true, import: 'default' });
const tracked = RareJewelTrackedFileSchema.parse(committed['../../../../data/rare-jewels/tracked.json']);
const tradeTexts = statTexts(CatalogueStatsFileSchema.parse(committed['../../../../data/catalogue/stats.json']));
const texts = modifierTexts(tradeTexts);
const statIds = [...new Set(tracked.entries.flatMap((entry) => entry.statIds))];

it('prints a text of its own for each tracked modifier', () => {
  expect(statIds.length).toBeGreaterThan(0);
  const printed = statIds.map((statId) => texts.get(statId) ?? '');
  // The search and the eye both ignore case, so two texts that differ only in case count as one.
  expect(new Set(printed.map((text) => text.toLowerCase())).size).toBe(statIds.length);
});

it('takes only the leading value from a trade text, and keeps it before `of`', () => {
  const removed = statIds.map((statId) => {
    const [trade = '', printed = ''] = [tradeTexts.get(statId), texts.get(statId)];
    const start = trade.length - printed.length;
    expect(trade.slice(start).toLowerCase()).toBe(printed.toLowerCase());
    expect(printed).toMatch(/^(?:[A-Z]|#% of )/);
    return trade.slice(0, start);
  });
  expect(new Set(removed)).toEqual(new Set(['', '#% ', '# to ', '#% to ']));
});
