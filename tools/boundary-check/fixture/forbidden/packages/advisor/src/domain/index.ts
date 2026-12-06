// Carries the edges `no-advisor-node-builtin-outside-shell` and `no-advisor-domain-to-npm-package`
// forbid. `dependency-cruiser` stands in for any npm package, as in the `core` fixture.
import type { ICruiseResult } from 'dependency-cruiser';
import type { Stats } from 'node:fs';

export type AdvisorDomainShape = { readonly stats: Stats; readonly cruise: ICruiseResult };
