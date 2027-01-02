import { readdirSync } from 'node:fs';
import nodePath from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { ESLint, type Linter } from 'eslint';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { type CliOptions, createVitest } from 'vitest/node';

import { WARM_UP_TIMEOUT_MS, warmRepositoryEslint } from './repository-eslint';

// Code outside every package is covered only by the tsconfig, Vitest and ESLint entries of the
// root, and a dropped entry fails neither command. Each tool is asked whether it still covers every
// `TARGETS` file; each checker also runs on a config with one entry removed (not vacuous).
const REPO_ROOT = nodePath.resolve(fileURLToPath(new URL('..', import.meta.url)));
const TOOLS_TSCONFIG = nodePath.join(REPO_ROOT, 'tsconfig.tools.json');
const SOLUTION_TSCONFIG = nodePath.join(REPO_ROOT, 'tsconfig.json');

/** JS too: a `.mjs` helper in a guarded directory escapes `*.ts`, so it is reported. */
const SOURCE = /\.[cm]?[jt]sx?$/;
const TEST = /\.test\.[cm]?[jt]sx?$/;
/** Runs in the `data` project, not in `root`. */
const DATA_TEST = /\.data\.test\.ts$/;

const abs = (relativePath: string): string => nodePath.join(REPO_ROOT, ...relativePath.split('/'));

// Read at run time so a new file is guarded with no edit. Subdirectories are skipped on purpose:
// `tools/boundary-check/fixture/` is excluded from every tool.
function directoryFiles(relativePath: string): string[] {
  return readdirSync(abs(relativePath), { withFileTypes: true })
    .filter((entry) => entry.isFile() && SOURCE.test(entry.name))
    .map((entry) => entry.name)
    .toSorted((a, b) => Number(a > b) - Number(a < b))
    .map((name) => nodePath.join(abs(relativePath), name));
}

interface Target {
  /** Repo-relative directory or file. */
  readonly path: string;
  /** Absolute paths of the files the target holds. */
  readonly files: readonly string[];
  /** `tsconfig.tools.json` `include` entry. */
  readonly tsInclude: string;
  /** Root Vitest project `include` entry, if the target holds tests. */
  readonly vitestInclude?: string;
  /** `eslint.config.mjs` `files` glob, and the `ignores` negation that un-ignores the target. */
  readonly eslint?: { readonly files: string; readonly negation?: string };
}

const DEFAULT_ESLINT: Target['eslint'] = { files: 'tools/**/*.ts' };

/** `globs` is the directory part of the two include entries that cover `directory`. */
const directoryTarget = (directory: string, globs: string, eslint: Target['eslint'] = DEFAULT_ESLINT): Target => ({
  path: directory,
  files: directoryFiles(directory),
  tsInclude: `${globs}/*.ts`,
  vitestInclude: `${globs}/*.test.ts`,
  eslint,
});

/** Git leaves an empty directory behind on a branch switch, so one without a source file is no target. */
const toolDirectories = (): string[] =>
  readdirSync(abs('tools'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `tools/${entry.name}`)
    .filter((directory) => directoryFiles(directory).length > 0);

const TRACKED_JSON_SCRIPTS = '.claude/skills/tracked-json/scripts';

const TARGETS: readonly Target[] = [
  directoryTarget(TRACKED_JSON_SCRIPTS, TRACKED_JSON_SCRIPTS, {
    files: `${TRACKED_JSON_SCRIPTS}/*.ts`,
    negation: `!${TRACKED_JSON_SCRIPTS}/`,
  }),
  ...toolDirectories().map((directory) => directoryTarget(directory, 'tools/*')),
  // Only `tsconfig.tools.json` lists it: its test lives in `test/`, and no
  // ESLint `files` glob names `.mjs` under `tools/`.
  { path: 'tools/prune-pages.mjs', files: [abs('tools/prune-pages.mjs')], tsInclude: 'tools/prune-pages.mjs' },
];

const testFiles = (target: Target): string[] => target.files.filter((path) => TEST.test(path) && !DATA_TEST.test(path));

// The specifier is computed so `tsc` neither pulls `eslint.config.mjs` into `tsconfig.tools.json`'s
// file list (TS6307) nor rejects the `.ts` extension (TS5097).
async function importDefault(file: string): Promise<unknown> {
  const module = (await import(pathToFileURL(nodePath.join(REPO_ROOT, file)).href)) as { default: unknown };
  return module.default;
}

/** Compares paths across tools: TypeScript and Vitest print `/`, `node:path` prints `\` on Windows. */
const key = (path: string): string => {
  const normalized = nodePath.resolve(path).replaceAll('\\', '/');
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
};

const relativeLabel = (path: string): string => key(path).slice(key(REPO_ROOT).length + 1);

function uncovered(expected: readonly string[], covered: Iterable<string>): string[] {
  const seen = new Set([...covered].map((path) => key(path)));
  return expected.filter((path) => !seen.has(key(path))).map((path) => relativeLabel(path));
}

// --- TypeScript -------------------------------------------------------------

function readJsonConfig(path: string): Record<string, unknown> {
  const result = ts.readConfigFile(path, ts.sys.readFile);
  if (result.error !== undefined) {
    throw new Error(ts.flattenDiagnosticMessageText(result.error.messageText, '\n'));
  }
  const config: unknown = result.config;
  if (typeof config !== 'object' || config === null) {
    throw new Error(`${path} does not hold a JSON object`);
  }
  return config as Record<string, unknown>;
}

/** Files that the parsed `tsconfig.tools.json` (or `json`, its stand-in) does not list as a root file. */
function tsUncovered(files: readonly string[], json: Record<string, unknown>): string[] {
  const parsed = ts.parseJsonConfigFileContent(json, ts.sys, REPO_ROOT, undefined, TOOLS_TSCONFIG);
  return uncovered(files, parsed.fileNames);
}

// --- ESLint -----------------------------------------------------------------

// Only the main lint block sets this rule. A file can match a later block (scoped to `tools/**`,
// tests, `*.config.*`) and still miss the main one, so it is not linted by the repo's rules.
const MAIN_BLOCK_RULE = 'max-lines';

/** Files that the flat config ignores, or that the main lint block does not reach. */
async function eslintUncovered(
  files: readonly string[],
  config: readonly Linter.Config[] | undefined,
): Promise<string[]> {
  const eslint =
    config === undefined
      ? await warmRepositoryEslint()
      : new ESLint({ cwd: REPO_ROOT, overrideConfigFile: true, overrideConfig: [...config] });
  const checked = await Promise.all(
    files.map(async (path) => {
      const isIgnored = await eslint.isPathIgnored(path);
      const calculated: unknown = isIgnored ? undefined : await eslint.calculateConfigForFile(path);
      const rules = (calculated as { rules?: Record<string, unknown> } | undefined)?.rules;
      return !isIgnored && rules?.[MAIN_BLOCK_RULE] !== undefined ? [path] : [];
    }),
  );
  return uncovered(files, checked.flat());
}

const loadEslintConfig = async (): Promise<readonly Linter.Config[]> =>
  (await importDefault('eslint.config.mjs')) as readonly Linter.Config[];

// --- Vitest -----------------------------------------------------------------

type VitestOptions = CliOptions;

interface Collected {
  readonly project: string;
  readonly moduleId: string;
}

/** The test files that Vitest's own glob collects into each project. */
async function vitestCollected(options: VitestOptions): Promise<Collected[]> {
  const vitest = await createVitest({ watch: false, run: true, root: REPO_ROOT, ...options });
  try {
    const specifications = await vitest.globTestSpecifications();
    return specifications.map(({ project, moduleId }) => ({ project: project.name, moduleId }));
  } finally {
    await vitest.close();
  }
}

/** The committed config's collection, shared by every positive case. */
const committedVitestCollected = ((): (() => Promise<Collected[]>) => {
  let collection: Promise<Collected[]> | undefined;
  return () => (collection ??= vitestCollected({}));
})();

const idsIn = (project: string, collected: readonly Collected[]): string[] =>
  collected.filter((one) => one.project === project).map(({ moduleId }) => moduleId);

/** One collection for each dropped entry: every directory of `tools/` shares one. */
const collectedWithout = new Map<string, Promise<Collected[]>>();

interface RootProject {
  test: { name: string; include: string[] };
}

async function loadRootProject(): Promise<RootProject | undefined> {
  const shipped = (await importDefault('vitest.config.ts')) as { test: { projects: unknown[] } };
  return shipped.test.projects.find(
    (project): project is RootProject =>
      typeof project === 'object' && (project as { test?: { name?: string } }).test?.name === 'root',
  );
}

// --- Assertions -------------------------------------------------------------

beforeAll(async () => {
  await warmRepositoryEslint();
}, WARM_UP_TIMEOUT_MS);

describe('tsconfig.json references tsconfig.tools.json', () => {
  it('so `tsc -b` builds it', () => {
    const parsed = ts.parseJsonConfigFileContent(
      readJsonConfig(SOLUTION_TSCONFIG),
      ts.sys,
      REPO_ROOT,
      undefined,
      SOLUTION_TSCONFIG,
    );
    const references = (parsed.projectReferences ?? []).map((reference) =>
      key(ts.resolveProjectReferencePath(reference)),
    );
    expect(references, 'tsconfig.json does not reference tsconfig.tools.json').toContain(key(TOOLS_TSCONFIG));
  });
});

const outsidePackages = (entries: readonly string[]): string[] =>
  entries.filter((entry) => entry.startsWith('tools/') || entry.startsWith('.claude/'));

it('TARGETS holds each directory with TypeScript under tools/, so a nested one cannot lose its tests', () => {
  const sources = readdirSync(abs('tools'), { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.ts'));
  const directories = new Set(sources.map((path) => nodePath.posix.dirname(`tools/${path.replaceAll('\\', '/')}`)));
  const known = new Set(TARGETS.map((target) => target.path));
  const missing = [...directories].filter((directory) => !known.has(directory) && !directory.includes('/fixture/'));
  expect(missing, 'tools/*/*.ts does not reach these: move the files to a directory directly under tools/').toEqual([]);
});

describe('TARGETS knows every tools/ and .claude/ include entry', () => {
  it('each tsconfig.tools.json include entry under tools/ or .claude/ is some target tsInclude', () => {
    const include = readJsonConfig(TOOLS_TSCONFIG)['include'] as string[];
    const known = new Set(TARGETS.map((target) => target.tsInclude));
    expect(
      outsidePackages(include).filter((entry) => !known.has(entry)),
      'TypeScript: tsconfig.tools.json include entries with no TARGETS row',
    ).toEqual([]);
  });

  it('each Vitest root project include entry under tools/ or .claude/ is some target vitestInclude', async () => {
    const root = await loadRootProject();
    expect(root, 'Vitest: vitest.config.ts has no root project').toBeDefined();
    const known = new Set(TARGETS.map((target) => target.vitestInclude));
    expect(
      outsidePackages(root?.test.include ?? []).filter((entry) => !known.has(entry)),
      'Vitest: vitest.config.ts root project include entries with no TARGETS row',
    ).toEqual([]);
  });
});

it('the Vitest data project collects every data test outside the packages', async () => {
  const tests = TARGETS.flatMap(({ files }) => files.filter((path) => DATA_TEST.test(path)));
  expect(tests.length).toBeGreaterThan(0);
  expect(uncovered(tests, idsIn('data', await committedVitestCollected()))).toEqual([]);
});

describe.each(TARGETS.map((target) => [target.path, target] as const))(
  '%s stays under type, lint and test coverage',
  (_path, target) => {
    const all = target.files.map((path) => relativeLabel(path));

    it('holds at least one source file, and a test file when Vitest lists it', () => {
      expect(target.files.length, `no source file in ${target.path}`).toBeGreaterThan(0);
      expect(
        target.vitestInclude === undefined || testFiles(target).length > 0,
        `no .test.ts file in ${target.path}`,
      ).toBe(true);
    });

    describe('TypeScript', () => {
      it(`tsconfig.tools.json include ${target.tsInclude} covers every file`, () => {
        expect(
          tsUncovered(target.files, readJsonConfig(TOOLS_TSCONFIG)),
          `TypeScript: tsconfig.tools.json (include ${target.tsInclude}) does not include`,
        ).toEqual([]);
      });

      it(`the checker reports every file when include ${target.tsInclude} is dropped`, () => {
        const json = readJsonConfig(TOOLS_TSCONFIG);
        const include = json['include'] as string[];
        expect(include, `TypeScript: tsconfig.tools.json has no include entry ${target.tsInclude}`).toContain(
          target.tsInclude,
        );
        const dropped = { ...json, include: include.filter((entry) => entry !== target.tsInclude) };
        expect(
          tsUncovered(target.files, dropped),
          `TypeScript: with tsconfig.tools.json include ${target.tsInclude} dropped, the checker did not report every file`,
        ).toEqual(all);
      });
    });

    const { eslint } = target;
    if (eslint !== undefined) {
      describe('ESLint', () => {
        const ignoresClause = eslint.negation === undefined ? '' : `, ignores ${eslint.negation}`;
        it('eslint.config.mjs lints every file', async () => {
          expect(
            await eslintUncovered(target.files, undefined),
            `ESLint: eslint.config.mjs (files ${eslint.files}${ignoresClause}) ignores or has no config for`,
          ).toEqual([]);
        });

        it(`the checker reports every file when files glob ${eslint.files} is dropped`, async () => {
          const config = await loadEslintConfig();
          expect(
            config.some((block) => block.files?.includes(eslint.files) === true),
            `ESLint: eslint.config.mjs has no files entry ${eslint.files}`,
          ).toBe(true);
          const dropped = config.map((block) =>
            block.files?.includes(eslint.files) === true
              ? { ...block, files: block.files.filter((entry) => entry !== eslint.files) }
              : block,
          );
          expect(
            await eslintUncovered(target.files, dropped),
            `ESLint: with eslint.config.mjs files glob ${eslint.files} dropped, the checker did not report every file`,
          ).toEqual(all);
        });

        const { negation } = eslint;
        if (negation !== undefined) {
          it(`the checker reports every file when ignores negation ${negation} is dropped`, async () => {
            const config = await loadEslintConfig();
            expect(
              config.some((block) => block.ignores?.includes(negation) === true),
              `ESLint: eslint.config.mjs has no ignores entry ${negation}`,
            ).toBe(true);
            const dropped = config.map((block) =>
              block.ignores?.includes(negation) === true
                ? { ...block, ignores: block.ignores.filter((entry) => entry !== negation) }
                : block,
            );
            expect(
              await eslintUncovered(target.files, dropped),
              `ESLint: with eslint.config.mjs ignores negation ${negation} dropped, the checker did not report every file`,
            ).toEqual(all);
          });
        }
      });
    }

    const { vitestInclude } = target;
    if (vitestInclude !== undefined) {
      describe('Vitest', () => {
        const tests = testFiles(target);

        it(`the root project include ${vitestInclude} collects every test file`, async () => {
          expect(
            uncovered(tests, idsIn('root', await committedVitestCollected())),
            `Vitest: the root project (include ${vitestInclude}) does not collect`,
          ).toEqual([]);
        });

        it(`the checker reports every test file when root include ${vitestInclude} is dropped`, async () => {
          const root = await loadRootProject();
          expect(
            root?.test.include,
            `Vitest: the root project in vitest.config.ts has no include entry ${vitestInclude}`,
          ).toContain(vitestInclude);
          const include = (root?.test.include ?? []).filter((entry) => entry !== vitestInclude);
          const collection =
            collectedWithout.get(vitestInclude) ??
            vitestCollected({ config: false, projects: [{ test: { ...root?.test, include } }] });
          collectedWithout.set(vitestInclude, collection);
          const collected = await collection;
          expect(
            uncovered(tests, idsIn('root', collected)),
            `Vitest: with root include ${vitestInclude} dropped, the checker did not report every test file`,
          ).toEqual(tests.map((path) => relativeLabel(path)));
        });
      });
    }
  },
);
