import { isInvokedDirectly } from '../entry-guard/is-invoked-directly.ts';
import { readStandardInput } from './lint-on-edit.ts';

// A PreToolUse hook for Antigravity mirroring `.claude/settings.json` deny rules. Run by bare `node`.

export interface GuardPayload {
  readonly toolName: string;
  readonly path: string;
  readonly command: string;
}

export interface GuardDecision {
  readonly decision?: 'deny';
  readonly reason?: string;
}

const ENV_DELIMITERS = /[\s"'`=\\/:;,()&|]+/;
const SEGMENT_DELIMITERS = /[;&|\r\n]+/;
const GIT_FLAGS_WITH_VALUE = new Set(['-c', '-C', '--git-dir', '--work-tree', '--namespace', '--config-env']);

function stringField(record: Readonly<Record<string, unknown>>, keys: readonly string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string') {return value;}
  }
  return '';
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

/** Parses an Antigravity (`toolCall`) or Claude Code (`tool_name`/`tool_input`) PreToolUse payload. */
export function parseGuardPayload(text: string): GuardPayload | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null) {return undefined;}
  const object = parsed as Record<string, unknown>;
  if ('toolCall' in object) {
    const toolCall = asRecord(object.toolCall);
    const name = typeof toolCall.name === 'string' ? toolCall.name : '';
    const outerFields = asRecord(toolCall.args);
    const fields = name === 'call_mcp_tool' ? asRecord(outerFields.Arguments) : outerFields;
    return {
      toolName: name,
      path: stringField(fields, ['Path', 'TargetFile', 'file_path', 'relative_path']),
      command: stringField(fields, ['CommandLine', 'command']),
    };
  }
  const fields = asRecord(object.tool_input);
  return {
    toolName: typeof object.tool_name === 'string' ? object.tool_name : '',
    path: stringField(fields, ['file_path', 'relative_path']),
    command: stringField(fields, ['command', 'CommandLine']),
  };
}

function isBlockedEnvironmentToken(token: string): boolean {
  const lower = token.toLowerCase();
  return (
    lower === '.env' ||
    lower.startsWith('.env*') ||
    lower.startsWith('.env?') ||
    (lower.startsWith('.env.') && lower !== '.env.example')
  );
}

/** True when `candidate` names `.env` or `.env.*`, excluding `.env.example`. */
export function isBlockedEnvironmentPath(candidate: string): boolean {
  const base = candidate.replaceAll('\\', '/').split('/').findLast((part) => part !== '') ?? '';
  return isBlockedEnvironmentToken(base);
}

function hasBlockedEnvironmentReference(command: string): boolean {
  return command.split(ENV_DELIMITERS).some((token) => isBlockedEnvironmentToken(token));
}

function gitSubcommandIndex(tokens: readonly string[]): number {
  let index = 1;
  while (index < tokens.length && (tokens[index] ?? '').startsWith('-')) {
    index += GIT_FLAGS_WITH_VALUE.has(tokens[index] ?? '') ? 2 : 1;
  }
  return index;
}

function gitDestructiveReason(tokens: readonly string[]): string | undefined {
  if (tokens[0]?.toLowerCase() !== 'git') {return undefined;}
  const index = gitSubcommandIndex(tokens);
  const subcommand = tokens[index]?.toLowerCase();
  if (subcommand === 'clean') {return 'Blocked destructive command: `git clean` is not allowed.';}
  const hasHard = subcommand === 'reset' && tokens.slice(index + 1).some((token) => token.toLowerCase() === '--hard');
  return hasHard ? 'Blocked destructive command: `git reset --hard` is not allowed.' : undefined;
}

function rmFlags(tokens: readonly string[]): string[] {
  const stop = tokens.indexOf('--', 1);
  const slice = stop === -1 ? tokens.slice(1) : tokens.slice(1, stop);
  return slice.filter((token) => token.startsWith('-'));
}

function hasShortFlag(flags: readonly string[], letter: string): boolean {
  return flags.some((flag) => !flag.startsWith('--') && flag.slice(1).toLowerCase().includes(letter));
}

function isRmRecursiveForce(tokens: readonly string[]): boolean {
  if (tokens[0]?.toLowerCase() !== 'rm') {return false;}
  const flags = rmFlags(tokens);
  const hasRecursive = flags.includes('--recursive') || hasShortFlag(flags, 'r');
  const hasForce = flags.includes('--force') || hasShortFlag(flags, 'f');
  return hasRecursive && hasForce;
}

function isRemoveItemRecursiveForce(tokens: readonly string[]): boolean {
  if (tokens[0]?.toLowerCase() !== 'remove-item') {return false;}
  const lower = new Set(tokens.slice(1).map((token) => token.toLowerCase()));
  return lower.has('-recurse') && lower.has('-force');
}

function destructiveReason(segment: string): string | undefined {
  const tokens = segment.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {return undefined;}
  const gitReason = gitDestructiveReason(tokens);
  if (gitReason !== undefined) {return gitReason;}
  if (isRmRecursiveForce(tokens)) {return 'Blocked destructive command: `rm -rf` is not allowed.';}
  return isRemoveItemRecursiveForce(tokens)
    ? 'Blocked destructive command: `Remove-Item -Recurse -Force` is not allowed.'
    : undefined;
}

/** Evaluates a PreToolUse payload and returns `{ decision: 'deny', reason }` or `{}`. */
export function evaluateGuard(stdin: string): GuardDecision {
  const payload = parseGuardPayload(stdin);
  if (payload === undefined) {return {};}
  if (payload.path !== '' && isBlockedEnvironmentPath(payload.path)) {
    return { decision: 'deny', reason: 'Blocked access to `.env` file (secrets are protected; `.env.example` is allowed).' };
  }
  if (payload.command !== '') {
    if (hasBlockedEnvironmentReference(payload.command)) {
      return { decision: 'deny', reason: 'Blocked shell command referencing `.env` file (secrets are protected; `.env.example` is allowed).' };
    }
    for (const segment of payload.command.split(SEGMENT_DELIMITERS)) {
      const reason = destructiveReason(segment);
      if (reason !== undefined) {return { decision: 'deny', reason };}
    }
  }
  return {};
}

if (isInvokedDirectly(import.meta.url)) {
  try {
    const decision = evaluateGuard(await readStandardInput());
    process.stdout.write(`${JSON.stringify(decision)}\n`);
    process.exitCode = 0;
  } catch (error) {
    process.stderr.write(`safety-guard: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
