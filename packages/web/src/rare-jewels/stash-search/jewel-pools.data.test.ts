import { CatalogueStatsFileSchema, RareJewelTrackedFileSchema, WeightsFileSchema } from '@poe/contracts';
import { jewelPool } from '@poe/core';
import { expect, it } from 'vitest';

import pools from './jewel-pools.json';

/** The committed pool file against the committed data (pnpm test:data). */
const committed = import.meta.glob<unknown>('../../../../../data/{weights.json,rare-jewels/tracked.json,catalogue/stats.json}', { eager: true, import: 'default' });
const read = (name: string): unknown => committed[`../../../../../data/${name}`];

it.each(['Ruby', 'Emerald', 'Sapphire'] as const)('holds the pool of %s that the committed data gives', (jewelType) => {
  const sources = {
    weights: WeightsFileSchema.parse(read('weights.json')),
    archetypes: RareJewelTrackedFileSchema.parse(read('rare-jewels/tracked.json')).archetypes,
    stats: CatalogueStatsFileSchema.parse(read('catalogue/stats.json')),
  };
  expect(pools[jewelType], 'jewel-pools.json is old: run pnpm jewels:pools').toEqual(jewelPool(jewelType, sources));
});
