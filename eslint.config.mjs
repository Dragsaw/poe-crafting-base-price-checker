import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import css from '@eslint/css';
import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

import local from './tools/eslint-rules/index.ts';

// ESM, not TypeScript: ESLint 10 needs `jiti` to load a `.ts` config.
// A file that matches no config block passes silently, so `files` must name every
// path `eslint .` should judge, not just `packages/**`.

/** Each message names AD-1 and says where the value comes from instead. */
const pure = (what) => `AD-1: core does not ${what}. The caller passes the value in.`;
const viaPort = (what) => `AD-1: core does not ${what}. \`sync\` or \`web\` does it through a port.`;

const IO = viaPort('perform I/O');
const CLOCK = pure('read the clock');
const RANDOM = pure('generate randomness');
const ENV = pure('read environment or config');

// AD-1: dependency-cruiser sees imports only, so these bans keep a global such as
// `Date.now()` or `fetch(...)` out of `core`. The `core` block below applies them.
const coreRestrictedGlobals = [
  ...[
    'fetch',
    'XMLHttpRequest',
    'WebSocket',
    'EventSource',
    'navigator',
    'localStorage',
    'sessionStorage',
    'indexedDB',
    'document',
    'location',
    'caches',
  ].map((name) => ({ name, message: IO })),
  // Banned whole: otherwise `globalThis.fetch` or `globalThis['Date'].now()`
  // bypasses the name bans. `core` has no use for any of them.
  ...['window', 'globalThis', 'self', 'global'].map((name) => ({ name, message: viaPort('reach the global object') })),
  { name: 'process', message: ENV },
  { name: 'crypto', message: RANDOM },
  { name: 'performance', message: CLOCK },
];

const corePurityProperties = [
  { object: 'Date', property: 'now', message: CLOCK },
  { object: 'Temporal', property: 'Now', message: CLOCK },
  { object: 'Math', property: 'random', message: RANDOM },
];

const corePuritySyntax = [
  { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: CLOCK },
  // `Date(...)` ignores its arguments and returns the current time as a string.
  { selector: "CallExpression[callee.name='Date']", message: CLOCK },
  { selector: "MemberExpression[object.type='MetaProperty'][property.name='env']", message: ENV },
];

// AD-41: depcruise sees imports, not calls, so these bans keep synthetic input in
// `shell/copy-key.ts`, and screen reads and clipboard writes out of `advisor` altogether.
const INPUT = 'AD-41: only `advisor/src/shell/copy-key.ts` sends synthetic input, and only the tap handler calls it.';
const SCREEN = 'AD-41, INV-4: the Advisor reads the item from its Item Text, never from the screen.';
const HOTKEY = 'AD-34: a passive `uiohook-napi` hook listens to Ctrl+A; a registered hotkey consumes it system-wide.';
const CLIPBOARD = 'AD-34: the Advisor reads the clipboard and never writes it.';

const advisorInputProperties = ['keyTap', 'keyToggle', 'sendInputEvent'].map((property) => ({ property, message: INPUT }));

const advisorReadOnlyProperties = [
  ...['desktopCapturer', 'capturePage'].map((property) => ({ property, message: SCREEN })),
  { property: 'globalShortcut', message: HOTKEY },
  ...['writeText', 'writeHTML', 'writeRTF', 'writeImage', 'writeBookmark', 'writeBuffer', 'write', 'clear'].map(
    (property) => ({ object: 'clipboard', property, message: CLIPBOARD }),
  ),
];

const FOCUS = 'INV-8, AD-35: a Badge window is shown only with `showInactive()`, never `show()` or `focus()`.';
const advisorBadgeWindowProperties = ['show', 'focus'].map((property) => ({ property, message: FOCUS }));

// koffi binds a Win32 function by its name in a string, which no import rule sees.
const WIN32 = 'AD-41: the shell binds no Win32 input, process-open or clipboard-write function.';
const WIN32_NAMES = 'SendInput|keybd_event|mouse_event|OpenProcess|SetClipboardData|EmptyClipboard';
const advisorWin32Syntax = [
  { selector: `Literal[value=/${WIN32_NAMES}/]`, message: WIN32 },
  { selector: `TemplateElement[value.raw=/${WIN32_NAMES}/]`, message: WIN32 },
];

const advisorRestrictedImports = {
  paths: [
    { name: 'electron', importNames: ['desktopCapturer'], message: SCREEN },
    { name: 'electron', importNames: ['globalShortcut'], message: HOTKEY },
  ],
};

const ADVISOR_FILES = ['packages/advisor/**/*.{ts,tsx,mts,cts}'];
const COPY_KEY_FILE = 'packages/advisor/src/shell/copy-key.ts';
const BADGE_DISPLAY_FILE = 'packages/advisor/src/shell/badge-display-electron.ts';
const ADVISOR_DOMAIN_FILES = ['packages/advisor/src/domain/**/*.{ts,tsx,mts,cts}'];
const ADVISOR_DOMAIN_TESTS = ['packages/advisor/src/domain/**/*.test.{ts,tsx,mts,cts}'];

/** Test code is exempt from the function, nesting and statement size rules. */
const TEST_FILES = ['**/*.test.{ts,tsx,mts,cts,mjs}', 'test/**'];

const sizeLimits = { skipBlankLines: true, skipComments: true };

// Type-aware rules cost far more than syntactic ones. Scoped to files a tsconfig covers;
// config files and `.mjs` scripts stay untyped, or they hit "file not found in project".
const typeAwareBlock = {
  files: ['packages/**/*.{ts,tsx,mts,cts}', 'test/**/*.ts', 'tools/**/*.ts', '.claude/skills/tracked-json/scripts/*.ts'],
  ignores: ['**/*.config.*'],
  languageOptions: {
    parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
  },
  rules: {
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/no-misused-promises': 'error',
    '@typescript-eslint/await-thenable': 'error',
    '@typescript-eslint/no-unnecessary-type-assertion': 'error',
    '@typescript-eslint/no-unsafe-argument': 'error',
    '@typescript-eslint/no-unsafe-assignment': 'error',
    '@typescript-eslint/no-unsafe-call': 'error',
    '@typescript-eslint/no-unsafe-member-access': 'error',
    '@typescript-eslint/no-unsafe-return': 'error',
    '@typescript-eslint/no-unsafe-enum-comparison': 'error',
  },
};

export default tseslint.config(
  {
    // An unused `eslint-disable` is a finding, so a suppression cannot outlive
    // the code it excused.
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      // The boundary fixtures hold deliberate violations and are never linted,
      // typechecked or cruised by the shipped config.
      'tools/boundary-check/fixture/**',
      'docs/**',
      'data/**',
      '_bmad/**',
      // All of `.claude/` except the tracked-json scripts, which `pnpm check` judges.
      // A negation cannot reach inside an ignored directory, so each level ignores
      // its children with `*` and un-ignores the one directory on the path.
      '.claude/*',
      '!.claude/skills/',
      '.claude/skills/*',
      '!.claude/skills/tracked-json/',
      '.claude/skills/tracked-json/*',
      '!.claude/skills/tracked-json/scripts/',
      '.serena/**',
      '.impeccable/**',
      '.agents/**',
    ],
  },
  {
    files: [
      'packages/**/*.{ts,tsx,mts,cts}',
      'test/**/*.ts',
      'tools/**/*.ts',
      '.claude/skills/tracked-json/scripts/*.ts',
      '*.{ts,mts,cts,mjs}',
      'tools/**/*.mjs',
      // Leading-dot filenames are not matched by a `*` glob.
      '.dependency-cruiser.mjs',
      // A node script with no extension, so no glob by extension reaches it.
      '.githooks/commit-msg',
      '.githooks/pre-push',
    ],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      sonarjs.configs.recommended,
      unicorn.configs.recommended,
      comments.recommended,
    ],
    // The lint-on-edit server (eslint_d) loads other configs too, and then typescript-eslint
    // cannot infer the root.
    languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } },
    plugins: { local },
    rules: {
      // Comments: no core or plugin rule bounds their length (the size rules skip them).
      'local/max-comment-run': ['error', { maxLines: 3 }],

      // Size and complexity.
      'max-lines': ['error', { max: 300, ...sizeLimits }],
      'max-lines-per-function': ['error', { max: 60, ...sizeLimits }],
      complexity: ['error', 10],
      'sonarjs/cognitive-complexity': ['error', 15],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      'max-nested-callbacks': ['error', 3],
      'max-statements': ['error', 30],
      'max-classes-per-file': ['error', 1],

      // Type escapes.
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' },
      ],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': false,
          minimumDescriptionLength: 10,
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',

      // Ways to bypass the gate. Deferred work goes to docs/stories/deferred-work.md.
      '@eslint-community/eslint-comments/require-description': 'error',
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'hack', 'xxx'], location: 'anywhere' }],
      'no-console': 'error',
      eqeqeq: 'error',
      curly: ['error', 'all'],
      'no-param-reassign': 'error',
      'no-else-return': 'error',
      'no-await-in-loop': 'error',
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error',

      // Contradicts the repo's JSDoc style (multi-line blocks with a `*` gutter).
      'unicorn/single-line-block-comment-style': 'off',
      'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
      // Conflicts with unicorn/prefer-await, which the repo follows.
      'unicorn/prefer-then-catch': 'off',
      // Kebab-case for every file; React `.tsx` files may also be PascalCase (see below).
      'unicorn/filename-case': ['error', { cases: { kebabCase: true } }],
    },
  },
  {
    // CSS gets the comment-run limit only; the TS rules above do not apply to it.
    files: ['packages/**/*.css'],
    language: 'css/css',
    plugins: { css, local },
    rules: { 'local/max-comment-run': ['error', { maxLines: 3 }] },
  },
  {
    // React components are named after the component they export.
    files: ['packages/web/**/*.tsx'],
    rules: {
      'unicorn/filename-case': ['error', { cases: { kebabCase: true, pascalCase: true } }],
    },
  },
  {
    // CLIs and the git hooks print to the terminal by design.
    files: ['tools/**', '.githooks/**'],
    rules: { 'no-console': 'off' },
  },
  {
    // Config files, scripts and tests run top-level code and export for their tests by design.
    files: ['**/*.config.*', 'tools/**/*.mjs', 'packages/web/src/test-setup.ts', ...TEST_FILES],
    rules: {
      'unicorn/no-top-level-side-effects': 'off',
      'unicorn/no-exports-in-scripts': 'off',
    },
  },
  {
    // Web tests query `document`, not an element, and test-setup assigns to globals by purpose.
    files: [
      'packages/web/**/*.test.{ts,tsx}',
      'packages/web/src/test-setup.ts',
      'packages/web/src/test-support/**',
      'test/setup.ts',
      'test/global-setup.ts',
    ],
    rules: {
      'unicorn/prefer-scoped-selector': 'off',
      'unicorn/require-css-escape': 'off',
      'unicorn/no-global-object-property-assignment': 'off',
    },
  },
  {
    files: TEST_FILES,
    rules: {
      'max-lines-per-function': 'off',
      complexity: 'off',
      'max-depth': 'off',
      'max-nested-callbacks': 'off',
      'max-statements': 'off',
      // Tests nest calls as `expect(await f(g(x)))`.
      'unicorn/max-nested-calls': 'off',
    },
  },
  {
    files: ['**/*.test.{ts,tsx,mts,cts,mjs}'],
    plugins: { vitest },
    rules: {
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      'vitest/expect-expect': 'error',
      'vitest/no-conditional-expect': 'error',
      'vitest/no-identical-title': 'error',
      // The repo's `expect(x, 'message')` idiom passes a second argument.
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
    },
  },
  // `LINT_FAST=1` (the post-edit hook) skips the whole type-aware block for speed;
  // `pnpm lint` and CI run it.
  ...(process.env.LINT_FAST === '1' ? [] : [typeAwareBlock]),
  {
    // AD-1 purity for `core` (see `coreRestrictedGlobals`). `Date` itself stays
    // legal: `Date.parse(s)` and `new Date(s)` are pure, and `chunk-order.ts`
    // uses `Date.parse`. Tests are exempt.
    files: ['packages/core/src/**/*.{ts,tsx,mts,cts}'],
    ignores: ['packages/core/src/**/*.test.{ts,tsx,mts,cts}'],
    rules: {
      'no-restricted-globals': ['error', ...coreRestrictedGlobals],
      'no-restricted-properties': ['error', ...corePurityProperties],
      'no-restricted-syntax': ['error', ...corePuritySyntax],
    },
  },
  // The advisor blocks below replace a rule's options whole, never merge them, so each block
  // states its full list. The last block that matches a file wins.
  {
    files: ADVISOR_FILES,
    rules: {
      'no-restricted-properties': ['error', ...advisorInputProperties, ...advisorReadOnlyProperties],
      'no-restricted-imports': ['error', advisorRestrictedImports],
      'no-restricted-syntax': ['error', ...advisorWin32Syntax],
    },
  },
  {
    files: [COPY_KEY_FILE],
    rules: { 'no-restricted-properties': ['error', ...advisorReadOnlyProperties] },
  },
  {
    files: [BADGE_DISPLAY_FILE],
    rules: {
      'no-restricted-properties': [
        'error',
        ...advisorInputProperties,
        ...advisorReadOnlyProperties,
        ...advisorBadgeWindowProperties,
      ],
    },
  },
  {
    // `advisor/domain` is pure in the AD-1 sense (AD-32), so it takes the `core` bans too.
    files: ADVISOR_DOMAIN_FILES,
    ignores: ADVISOR_DOMAIN_TESTS,
    rules: {
      'no-restricted-globals': ['error', ...coreRestrictedGlobals],
      'no-restricted-properties': [
        'error',
        ...corePurityProperties,
        ...advisorInputProperties,
        ...advisorReadOnlyProperties,
      ],
      'no-restricted-syntax': ['error', ...corePuritySyntax, ...advisorWin32Syntax],
    },
  },
);
