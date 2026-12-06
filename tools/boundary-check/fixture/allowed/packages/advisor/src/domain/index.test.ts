// An advisor `domain` test may import a Node builtin and an npm package, as a `core` test may.
import type { Stats } from 'node:fs';

import { expect, it } from 'vitest';

import type { AdvisorDomainShape } from './index';

export type ProbeShape = { readonly stats: Stats; readonly domain: AdvisorDomainShape };

it('is exempt from the advisor purity rules', () => {
  expect(true).toBe(true);
});
