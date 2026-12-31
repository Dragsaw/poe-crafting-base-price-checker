import { execFile } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { isInvokedDirectly } from '../entry-guard/is-invoked-directly.ts';
import { askLateServer } from './late-server.ts';

// Lint runs with `LINT_FAST=1`, which skips the type-aware block, so baselined findings look
// stale: hence `--pass-on-unpruned-suppressions`. Typecheck runs in `typecheck-on-stop.ts`.
// Run by bare `node` (type stripping): imports only builtins and `.ts` files of other tools.

export const CHECK_NAMES = ['lint', 'depcruise', 'crlf'] as const;
export type CheckName = (typeof CHECK_NAMES)[number];

/** A check returns its findings as text, or an empty string when the files are clean. */
export type Check = (files: readonly string[]) => Promise<string>;

/** The overall budget. A check that is still running then reports a timeout. */
export const TIMEOUT_MS = 30_000;

/** The most TypeScript and CSS files, and apart from them the most other files, the `git diff` fallback hands to the checks. */
export const MAX_DIFF_FILES = 20;

const MAX_BUFFER = 64 * 1024 * 1024;
const TYPESCRIPT_FILE = /\.tsx?$/;
/** ESLint lints CSS comment runs too (epic 4 retro A6). */
const LINTED_FILE = /\.(?:tsx?|css)$/;
const SKIPPED_SEGMENT = /(^|\/)(node_modules|dist)\//;
const RENAME_SYMBOL = /(?:^|[_:/])rename_symbol$/;
const REPLACE_IN_FILES = /(?:^|[_:/])replace_in_files$/;
const SERENA_EDIT_TOOLS = new Set([
  'replace_content',
  'replace_symbol_body',
  'insert_after_symbol',
  'insert_before_symbol',
  'rename_symbol',
  'replace_in_files',
  'safe_delete_symbol',
]);

export type HookFormat = 'claude' | 'antigravity';

export interface HookPayload {
  readonly format: HookFormat;
  readonly toolName: string;
  /** The raw path the tool names, absolute or relative to the project. Empty when it names none. */
  readonly path: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function pathField(fields: Readonly<Record<string, unknown>>): string {
  const candidate = fields.Path ?? fields.TargetFile ?? fields.file_path ?? fields.relative_path;
  return typeof candidate === 'string' ? candidate : '';
}

function parseAntigravityPayload(toolCallValue: unknown): HookPayload {
  const toolCall = asRecord(toolCallValue);
  const name = typeof toolCall.name === 'string' ? toolCall.name : '';
  const fields = asRecord(toolCall.args);
  if (name === 'call_mcp_tool') {
    const innerName = typeof fields.ToolName === 'string' ? fields.ToolName : '';
    return SERENA_EDIT_TOOLS.has(innerName)
      ? { format: 'antigravity', toolName: innerName, path: pathField(asRecord(fields.Arguments)) }
      : { format: 'antigravity', toolName: '', path: '' };
  }
  return { format: 'antigravity', toolName: name, path: pathField(fields) };
}

function parseClaudePayload(object: Readonly<Record<string, unknown>>): HookPayload {
  const fields = asRecord(object.tool_input);
  const candidate = fields.file_path ?? fields.relative_path;
  return {
    format: 'claude',
    toolName: typeof object.tool_name === 'string' ? object.tool_name : '',
    path: typeof candidate === 'string' ? candidate : '',
  };
}

/** The hook JSON on stdin. Returns `undefined` for anything that is not a tool payload. */
export function parsePayload(text: string): HookPayload | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null) {return undefined;}
  const object = parsed as Record<string, unknown>;
  return 'toolCall' in object ? parseAntigravityPayload(object.toolCall) : parseClaudePayload(object);
}

export type PathKind = 'file' | 'directory' | 'missing';

export interface SelectionDependencies {
  readonly root: string;
  readonly kindOf: (absolutePath: string) => PathKind;
  /** Repository-relative paths from `git diff --name-only HEAD`. */
  readonly changedFiles: () => Promise<readonly string[]>;
}

/** The repository-relative, forward-slash path, or `undefined` when `path` lies outside `root`. */
function insideRoot(root: string, candidate: string): string | undefined {
  const relativePath = path.relative(root, path.resolve(root, candidate));
  const isOutside = relativePath === '' || relativePath.startsWith('..') || path.isAbsolute(relativePath);
  return isOutside ? undefined : relativePath.replaceAll('\\', '/');
}

function wantedFile(candidate: string, dependencies: SelectionDependencies): string | undefined {
  const relativePath = insideRoot(dependencies.root, candidate);
  if (relativePath === undefined || SKIPPED_SEGMENT.test(relativePath)) {
    return undefined;
  }
  return dependencies.kindOf(path.resolve(dependencies.root, relativePath)) === 'file' ? relativePath : undefined;
}

// `replace_in_files` may name a directory or no path, and a rename reaches the references.
function canReachOtherFiles(payload: HookPayload, namedKind: PathKind): boolean {
  return RENAME_SYMBOL.test(payload.toolName) || (REPLACE_IN_FILES.test(payload.toolName) && namedKind !== 'file');
}

/** The edited files of any extension, repository-relative with forward slashes. Ignores missing files and directories. */
export async function selectFiles(payload: HookPayload, dependencies: SelectionDependencies): Promise<string[]> {
  const named = payload.path === '' ? undefined : wantedFile(payload.path, dependencies);
  const namedKind = payload.path === '' ? 'missing' : dependencies.kindOf(path.resolve(dependencies.root, payload.path));
  const files = new Set<string>(named === undefined ? [] : [named]);
  if (!canReachOtherFiles(payload, namedKind)) {return [...files];}
  // Each group has its own cap, so edited docs never push a linted file out of the selection.
  const sameGroup = (file: string): number => [...files].filter((other) => LINTED_FILE.test(other) === LINTED_FILE.test(file)).length;
  const changed = await dependencies.changedFiles();
  for (const candidate of changed) {
    const file = wantedFile(candidate, dependencies);
    if (file !== undefined && sameGroup(file) < MAX_DIFF_FILES) {files.add(file);}
  }
  return [...files];
}

/** Which of `files` a check applies to. */
export function checkedBy(check: CheckName, files: readonly string[]): string[] {
  switch (check) {
    case 'lint': {
      return files.filter((file) => LINTED_FILE.test(file));
    }
    // dependency-cruiser's rules name `packages/` only, and a CSS file has no imports to cruise.
    case 'depcruise': {
      return files.filter((file) => file.startsWith('packages/') && TYPESCRIPT_FILE.test(file));
    }
    case 'crlf': {
      return [...files];
    }
  }
}

/** Compares paths of edited files and tool output: both use forward slashes, and Windows ignores case. */
function samePathKey(text: string): string {
  const normalized = text.replaceAll('\\', '/').replace(/^\.\//, '');
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

interface DepcruiseViolation {
  readonly from?: string;
  readonly to?: string;
  readonly rule?: { readonly name?: string; readonly severity?: string };
}

/** The violations in `dependency-cruiser --output-type json` output whose `from` is one of `files`. */
export function filterDepcruiseViolations(json: string, files: readonly string[]): string {
  const wanted = new Set(files.map((file) => samePathKey(file)));
  const parsed = JSON.parse(json) as { summary?: { violations?: DepcruiseViolation[] } };
  return (parsed.summary?.violations ?? [])
    .filter((violation) => wanted.has(samePathKey(violation.from ?? '')) && violation.rule?.severity !== 'ignore')
    .map((violation) => {
      const { rule } = violation;
      return `${rule?.severity ?? 'error'} ${rule?.name ?? 'violation'}: ${violation.from ?? ''} -> ${violation.to ?? ''}`;
    })
    .join('\n');
}

/** A NUL byte in the first 8000 bytes marks a binary file, as git's own diff probe does. Any CR in a text file is a finding. */
const BINARY_PROBE_BYTES = 8000;
const CARRIAGE_RETURN = 0x0D;

function isTextWithCarriageReturn(bytes: Uint8Array): boolean {
  return !bytes.subarray(0, BINARY_PROBE_BYTES).includes(0) && bytes.includes(CARRIAGE_RETURN);
}

/** One line for each text file of `files` that holds a carriage return (AGENT-WORKFLOW.md, *The gate runs in four places*). */
export function carriageReturnFindings(files: readonly string[], readBytes: (file: string) => Uint8Array): string {
  return files
    .filter((file) => isTextWithCarriageReturn(readBytes(file)))
    .map((file) => `${file}: holds a carriage return. Convert its line endings to LF.`)
    .join('\n');
}

/** The report for the checks that found something, grouped by check. Empty when all are clean. */
export function formatReport(findings: Readonly<Partial<Record<CheckName, string>>>): string {
  const sections = CHECK_NAMES.filter((name) => (findings[name]?.trim() ?? '') !== '').map(
    (name) => `== ${name} ==\n${findings[name]?.trim() ?? ''}`,
  );
  const heading = 'lint-on-edit: findings in the edited file. Fix them. `pnpm check` runs the full gate.';
  return sections.length === 0 ? '' : [heading, ...sections].join('\n\n');
}

export interface HookResult {
  readonly code: 0 | 2;
  readonly report: string;
  readonly stdout?: string;
}

export interface HookDependencies extends SelectionDependencies {
  readonly checks: Readonly<Record<CheckName, Check>>;
  readonly timeoutMs: number;
}

function finishHook(format: HookFormat, report: string): HookResult {
  if (format === 'antigravity') {
    const stdout =
      report === '' ? '{}' : JSON.stringify({ overwriteResult: `Edit applied, but lint-on-edit found issues:\n\n${report}` });
    return { code: 0, report: '', stdout };
  }
  return { code: report === '' ? 0 : 2, report };
}

/** Runs one check; a throw or a timeout becomes a finding, because a silent failure would pass the file. */
async function guarded(name: CheckName, check: Check, files: readonly string[], timeoutMs: number): Promise<string> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<string>((done) => {
    timer = setTimeout(() => {
      done(`${name} did not finish within ${timeoutMs / 1000}s. Run \`pnpm check\`.`);
    }, timeoutMs);
  });
  try {
    return await Promise.race([check(files), timeout]);
  } catch (error) {
    return `${name} failed to run: ${error instanceof Error ? error.message : String(error)}`;
  } finally {
    clearTimeout(timer);
  }
}

/** The whole hook: stdin text in, exit code and report out. The checks run concurrently. */
export async function runHook(stdin: string, dependencies: HookDependencies): Promise<HookResult> {
  const payload = parsePayload(stdin);
  if (payload === undefined) {return { code: 0, report: '' };}
  const files = await selectFiles(payload, dependencies);
  if (files.length === 0) {return finishHook(payload.format, '');}
  const results = await Promise.all(
    CHECK_NAMES.map(async (name) => {
      const own = checkedBy(name, files);
      const text = own.length === 0 ? '' : await guarded(name, dependencies.checks[name], own, dependencies.timeoutMs);
      return [name, text] as const;
    }),
  );
  const report = formatReport(Object.fromEntries(results));
  return finishHook(payload.format, report);
}

interface RunOptions {
  readonly environment?: NodeJS.ProcessEnv;
  readonly timeoutMs?: number;
}

interface RunResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Runs a program to the end and never rejects on a non-zero exit. The timeout kills it. */
export function run(
  file: string,
  arguments_: readonly string[],
  cwd: string,
  { environment = process.env, timeoutMs = TIMEOUT_MS }: RunOptions = {},
): Promise<RunResult> {
  return new Promise((done, fail) => {
    execFile(
      file,
      [...arguments_],
      { cwd, env: environment, timeout: timeoutMs, maxBuffer: MAX_BUFFER, windowsHide: true, encoding: 'utf8' },
      (error, stdout, stderr) => {
        const code = (error as { code?: unknown } | null)?.code;
        if (error !== null && typeof code !== 'number') {fail(error);}
        else {done({ code: typeof code === 'number' ? code : 0, stdout, stderr });}
      },
    );
  });
}

/** The checks, run through `node` on the repository's own `node_modules`. */
export function realChecks(root: string): Record<CheckName, Check> {
  const node = process.execPath;
  const bin = (...segments: string[]): string => path.join(root, 'node_modules', ...segments);
  return {
    // The eslint_d server keeps ESLint loaded between edits. It runs from the temporary
    // directory because Windows cannot remove a worktree that is a process's cwd.
    async lint(files) {
      const environment = { ...process.env, LINT_FAST: '1', ESLINT_D_ROOT: root };
      const server = bin('eslint_d', 'bin', 'eslint_d.js');
      // Node caches the modules of the local rules, so an edited rule loads only in a new server.
      if (files.some((file) => file.startsWith('tools/eslint-rules/'))) {await run(node, [server, 'stop'], os.tmpdir(), { environment });}
      const suppressions = path.join(root, 'eslint-suppressions.json');
      const flags = ['--no-warn-ignored', '--max-warnings=0', '--pass-on-unpruned-suppressions'];
      if (existsSync(suppressions)) {flags.push('--suppressions-location', suppressions);}
      const result = await askLateServer(() => run(node, [server, ...flags, ...files.map((file) => path.join(root, file))], os.tmpdir(), { environment }));
      return result.code === 0 ? '' : result.stdout + result.stderr;
    },
    async depcruise(files) {
      const cruiser = bin('dependency-cruiser', 'bin', 'dependency-cruiser.mjs');
      const result = await run(node, [cruiser, ...files, '--config', '.dependency-cruiser.mjs', '--output-type', 'json'], root);
      if (result.stdout.trim() === '') {return result.code === 0 ? '' : result.stderr;}
      return filterDepcruiseViolations(result.stdout, files);
    },
    // Git never normalises an ignored file such as `.env`, so a CR there is no fault.
    async crlf(files) {
      const ignored = await run('git', ['check-ignore', '--', ...files], root);
      const skipped = new Set(ignored.stdout.split(/\r?\n/).filter((line) => line !== '').map((line) => samePathKey(line)));
      const kept = files.filter((file) => !skipped.has(samePathKey(file)));
      return carriageReturnFindings(kept, (file) => readFileSync(path.join(root, file)));
    },
  };
}

function statKind(absolutePath: string): PathKind {
  try {
    return statSync(absolutePath).isDirectory() ? 'directory' : 'file';
  } catch {
    return 'missing';
  }
}

async function changedFiles(root: string): Promise<string[]> {
  try {
    const result = await run('git', ['diff', '--name-only', 'HEAD'], root);
    return result.stdout.split(/\r?\n/).filter((line) => line !== '');
  } catch {
    return [];
  }
}

export async function readStandardInput(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {chunks.push(chunk as Buffer);}
  return Buffer.concat(chunks).toString('utf8');
}

/** `LINT_ON_EDIT_ROOT` points the hook at another repository layout. The tests use it. */
async function main(): Promise<number> {
  const root = process.env.LINT_ON_EDIT_ROOT ?? path.resolve(import.meta.dirname, '../..');
  const result = await runHook(await readStandardInput(), {
    root,
    kindOf: statKind,
    changedFiles: () => changedFiles(root),
    checks: realChecks(root),
    timeoutMs: TIMEOUT_MS,
  });
  if (result.stdout !== undefined) {process.stdout.write(`${result.stdout}\n`);}
  if (result.report !== '') {process.stderr.write(`${result.report}\n`);}
  return result.code;
}

if (isInvokedDirectly(import.meta.url)) {
  try {
    process.exitCode = await main();
  } catch (error) {
    process.stderr.write(`lint-on-edit: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
