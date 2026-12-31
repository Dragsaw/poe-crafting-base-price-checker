// Package graph and `core` import purity: AD-1, NFR-4. The `advisor` rules: AD-32, AD-41.
// Single source of the rules: `tools/boundary-check/boundary.test.ts` cruises a fixture
// with them unmodified, so a weakened rule fails that test.

/** An npm package, resolved (`node_modules/<name>/...`) or not (the bare specifier). */
const npm = (names) => `(^|/)node_modules/(${names})/|^(${names})(/|$)`;

const ELECTRON_OR_KOFFI = npm('electron|koffi');
const UIOHOOK = npm('uiohook-napi');
const NATIVE = npm('electron|koffi|uiohook-napi');
const SCREEN_OR_INPUT_PACKAGES = npm(
  String.raw`screenshot-desktop|node-screenshots|tesseract\.js|electron-overlay-window|robotjs|@nut-tree(-fork)?/[^/]+`,
);
const TEST_FILE = String.raw`\.test\.ts$`;

/** @type {import('dependency-cruiser').IForbiddenRuleType[]} */
export const rules = [
  {
    name: 'no-core-to-sync',
    severity: 'error',
    comment:
      'Forbidden edge core -> sync. The graph is one-way: contracts -> core -> sync/web. `core` is pure and must not reach into the imperative shell (AD-1).',
    from: { path: '^packages/core/' },
    to: { path: '^packages/sync/' },
  },
  {
    name: 'no-core-to-web',
    severity: 'error',
    comment:
      'Forbidden edge core -> web. The graph is one-way: contracts -> core -> sync/web. `core` is pure and must not reach into the view (AD-1).',
    from: { path: '^packages/core/' },
    to: { path: '^packages/web/' },
  },
  {
    name: 'no-sync-to-web',
    severity: 'error',
    comment:
      'Forbidden edge sync -> web. `sync` and `web` are siblings and never import each other; a shape they both need belongs in `contracts` or `core` (AD-1).',
    from: { path: '^packages/sync/' },
    to: { path: '^packages/web/' },
  },
  {
    name: 'no-web-to-sync',
    severity: 'error',
    comment:
      'Forbidden edge web -> sync. `sync` and `web` are siblings and never import each other; a shape they both need belongs in `contracts` or `core` (AD-1).',
    from: { path: '^packages/web/' },
    to: { path: '^packages/sync/' },
  },
  {
    name: 'no-contracts-to-sibling',
    severity: 'error',
    comment:
      'Forbidden edge contracts -> sibling. `contracts` sits at the root of the graph and depends on nothing in this workspace (AD-1).',
    from: { path: '^packages/contracts/' },
    to: { path: '^packages/(core|sync|web|advisor)/' },
  },
  {
    name: 'no-core-to-node-builtin',
    severity: 'error',
    comment:
      'Forbidden edge core -> Node builtin (`node:fs`, `fs`, ...). `core` performs no I/O; I/O belongs in the imperative shell (AD-1). Test files are exempt.',
    from: { path: '^packages/core/src/', pathNot: TEST_FILE },
    to: { dependencyTypes: ['core'] },
  },
  {
    name: 'no-core-to-npm-package',
    severity: 'error',
    comment:
      'Forbidden edge core -> npm package. `core` is pure and imports nothing outside `packages/`; workspace edges are left to the direction rules (AD-1). Path-based, so an undeclared package (npm-no-pkg, unknown) is caught too; builtins are left to no-core-to-node-builtin. Test files are exempt.',
    from: { path: '^packages/core/src/', pathNot: TEST_FILE },
    to: { pathNot: '^packages/', dependencyTypesNot: ['core'] },
  },
  {
    name: 'no-package-to-advisor',
    severity: 'error',
    comment: 'Forbidden edge into `advisor`. No other package imports the desktop shell (AD-32).',
    from: { path: '^packages/(contracts|core|sync|web)/' },
    to: { path: '^packages/advisor/' },
  },
  {
    name: 'no-package-to-jewels-curate',
    severity: 'error',
    comment:
      'Forbidden edge into `tools/jewels-curate/`. AI runs only in the offline curation tool, and no runtime package imports it (AD-1, AD-52).',
    from: { path: '^packages/' },
    to: { path: '^tools/jewels-curate/' },
  },
  {
    name: 'no-advisor-to-sync-or-web',
    severity: 'error',
    comment:
      'Forbidden edge advisor -> sync or web. `advisor` imports `contracts` and `core` only; a shape it shares with a sibling moves down (AD-1, AD-32).',
    from: { path: '^packages/advisor/' },
    to: { path: '^packages/(sync|web)/' },
  },
  {
    name: 'no-advisor-node-builtin-outside-shell',
    severity: 'error',
    comment:
      'Forbidden edge advisor/src -> Node builtin outside `shell/`. `domain/` is pure and `badge/` runs in a renderer; only `shell/` touches the machine (AD-32). Test files are exempt.',
    from: { path: '^packages/advisor/src/', pathNot: `^packages/advisor/src/shell/|${TEST_FILE}` },
    to: { dependencyTypes: ['core'] },
  },
  {
    name: 'no-advisor-domain-to-npm-package',
    severity: 'error',
    comment:
      'Forbidden edge advisor/domain -> npm package. `domain/` is pure in the AD-1 sense and imports `core` and `contracts` only (AD-32). Test files are exempt.',
    from: { path: '^packages/advisor/src/domain/', pathNot: TEST_FILE },
    to: { pathNot: '^packages/', dependencyTypesNot: ['core'] },
  },
  {
    name: 'no-advisor-badge-outside-domain',
    severity: 'error',
    comment:
      'Forbidden edge advisor/badge -> anything but `domain/`. The renderer paints a finished Badge and computes nothing (AD-32, AD-35). Builtins are left to no-advisor-node-builtin-outside-shell. Test files are exempt.',
    from: { path: '^packages/advisor/src/badge/', pathNot: TEST_FILE },
    to: { pathNot: '^packages/advisor/src/(badge|domain)/', dependencyTypesNot: ['core'] },
  },
  {
    name: 'only-advisor-shell-to-electron-or-koffi',
    severity: 'error',
    comment:
      'Forbidden edge to `electron` or `koffi` from outside `advisor/src/shell/`. Only the shell touches the machine, and no test loads the Electron binary (AD-32).',
    from: { path: '^packages/', pathNot: '^packages/advisor/src/shell/' },
    to: { path: ELECTRON_OR_KOFFI },
  },
  {
    name: 'only-copy-key-and-hook-to-uiohook',
    severity: 'error',
    comment:
      'Forbidden edge to `uiohook-napi`. Only `shell/copy-key.ts`, the one input module, and `shell/keyboard-hook-uiohook.ts`, the passive hook, import it (AD-34, AD-41).',
    from: { path: '^packages/', pathNot: String.raw`^packages/advisor/src/shell/(copy-key|keyboard-hook-uiohook)\.ts$` },
    to: { path: UIOHOOK },
  },
  {
    name: 'only-main-to-copy-key',
    severity: 'error',
    comment:
      'Forbidden edge to `shell/copy-key.ts`. Only the composition root imports the input module, and hands it to the tap handler as its copy port (AD-41).',
    from: { path: '^packages/', pathNot: String.raw`^packages/advisor/src/shell/main\.ts$` },
    to: { path: String.raw`^packages/advisor/src/shell/copy-key\.ts$` },
  },
  {
    name: 'no-screen-or-input-package',
    severity: 'error',
    comment:
      'Forbidden edge to a screenshot, OCR, whole-window overlay or synthetic-input package. The Advisor reads the item only from its Item Text, and `shell/copy-key.ts` is its one input module (AD-35, AD-41, INV-4).',
    from: { path: '^packages/' },
    to: { path: SCREEN_OR_INPUT_PACKAGES },
  },
  {
    name: 'no-advisor-test-reaches-native',
    severity: 'error',
    comment:
      'Forbidden path from an advisor test to `electron`, `koffi` or `uiohook-napi`. Loading `electron` downloads its binary; tests use the port fakes (AD-32).',
    from: { path: `^packages/advisor/.*${TEST_FILE}` },
    to: { path: NATIVE, reachable: true },
  },
];
