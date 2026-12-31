import { rareJewelCanonicalKey } from '@poe/contracts';
import type { RareJewelTrackedEntry } from '@poe/contracts';

import type { ChunkStep } from '../chunk/run-chunk.ts';
import { createPricingStep } from '../pricing/price-entry.ts';
import type { PricingStepOptions } from '../pricing/price-entry.ts';
import { buildRareJewelSearchBody } from './search-body.ts';

/** The pricing step for one triple (AD-48), with the price rule and states of the crafting bases. */
export function createRareJewelPricingStep(options: PricingStepOptions): ChunkStep<RareJewelTrackedEntry> {
  return createPricingStep(options, { keyOf: rareJewelCanonicalKey, buildBody: buildRareJewelSearchBody });
}
