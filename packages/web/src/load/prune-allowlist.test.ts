import { expect, it } from 'vitest';

import { RARE_JEWEL_ARTIFACT_ORDER, RARE_JEWEL_ARTIFACTS } from '../rare-jewels/rare-jewel-artifacts';
import { ARTIFACT_ORDER, ARTIFACTS } from './artifacts';

interface AllowlistEntry {
  readonly path: string;
  readonly required: boolean;
}

// `tools/prune-pages.mjs` is outside `rootDir`: a static import would pull it into the program.
// `import.meta.dirname`, not `import.meta.url`: under jsdom the url is not `file:`.
const SCRIPT = `${(import.meta as ImportMeta & { readonly dirname: string }).dirname}/../../../../tools/prune-pages.mjs`;

const { ALLOWLIST: allowlist } = (await import(/* @vite-ignore */ SCRIPT)) as { ALLOWLIST: readonly AllowlistEntry[] };

/** What `pnpm build` keeps of `data/` is exactly what the two modes fetch (AD-24, AD-50). */
it('prunes the Pages copy to exactly the union of both descriptor sets, each path once', () => {
  const descriptors = [
    ...ARTIFACT_ORDER.map((key) => ARTIFACTS[key]),
    ...RARE_JEWEL_ARTIFACT_ORDER.map((key) => RARE_JEWEL_ARTIFACTS[key]),
  ];
  // A path of both sets with two classes would let the build publish without a file that one mode requires.
  expect(new Set(descriptors.map(({ path, class: artifactClass }) => `${path} ${artifactClass}`)).size).toBe(new Set(descriptors.map(({ path }) => path)).size);
  const union = new Map(descriptors.map(({ path, class: artifactClass }) => [path, { path, required: artifactClass === 'required' }]));
  expect(allowlist).toEqual(union.values().toArray());
  expect(allowlist).toHaveLength(10);
});

it('orders every key of each descriptor set, and keeps ARTIFACTS at seven', () => {
  expect(Object.keys(ARTIFACTS)).toHaveLength(7);
  expect(new Set(ARTIFACT_ORDER)).toEqual(new Set(Object.keys(ARTIFACTS)));
  expect(new Set(RARE_JEWEL_ARTIFACT_ORDER)).toEqual(new Set(Object.keys(RARE_JEWEL_ARTIFACTS)));
});

it('takes no rare-jewels file as required: an absent one is no failure', () => {
  expect(allowlist.filter(({ path }) => path.startsWith('rare-jewels/')).map(({ required }) => required)).toEqual([false, false, false]);
});
