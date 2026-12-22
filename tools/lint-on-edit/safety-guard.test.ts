import { describe, expect, it } from 'vitest';

import { evaluateGuard, isBlockedEnvironmentPath, parseGuardPayload } from './safety-guard';

const agy = (name: string, arguments_: Record<string, unknown>): string =>
  JSON.stringify({ toolCall: { id: 'toolu_01', name, args: arguments_ } });

const claude = (toolName: string, input: Record<string, unknown>): string =>
  JSON.stringify({ tool_name: toolName, tool_input: input });

describe('parseGuardPayload', () => {
  it('parses Antigravity camelCase file and shell payloads', () => {
    expect(parseGuardPayload(agy('read_file', { Path: '/repo/.env' }))).toEqual({
      toolName: 'read_file',
      path: '/repo/.env',
      command: '',
    });
    expect(parseGuardPayload(agy('replace_file_content', { TargetFile: String.raw`C:\repo\.env.local` }))).toEqual({
      toolName: 'replace_file_content',
      path: String.raw`C:\repo\.env.local`,
      command: '',
    });
    expect(parseGuardPayload(agy('run_command', { CommandLine: 'git status' }))).toEqual({
      toolName: 'run_command',
      path: '',
      command: 'git status',
    });
  });

  it('parses Claude Code snake_case payloads', () => {
    expect(parseGuardPayload(claude('Read', { file_path: '/repo/.env' }))).toEqual({
      toolName: 'Read',
      path: '/repo/.env',
      command: '',
    });
    expect(parseGuardPayload(claude('Bash', { command: 'git status' }))).toEqual({
      toolName: 'Bash',
      path: '',
      command: 'git status',
    });
  });

  it.each(['', 'not json', 'null', '42'])('returns undefined for %j', (text) => {
    expect(parseGuardPayload(text)).toBeUndefined();
  });
});

describe('isBlockedEnvironmentPath', () => {
  it.each(['.env', '/repo/.env', String.raw`C:\repo\.env`, '.env.local', '/repo/.env.production', '.ENV', '.Env.dev'])(
    'blocks %s',
    (candidate) => {
      expect(isBlockedEnvironmentPath(candidate)).toBe(true);
    },
  );

  it.each(['.env.example', '/repo/.env.example', String.raw`C:\repo\.env.example`, 'packages/web/src/env.d.ts', 'my.env'])(
    'allows %s',
    (candidate) => {
      expect(isBlockedEnvironmentPath(candidate)).toBe(false);
    },
  );
});

describe('evaluateGuard', () => {
  it('denies .env and .env.* on file tools in both payload formats', () => {
    for (const stdin of [
      agy('read_file', { Path: '/repo/.env' }),
      agy('view_file', { TargetFile: String.raw`C:\repo\.env.local` }),
      agy('edit_file', { Path: '.env.production' }),
      agy('call_mcp_tool', { ServerName: 'poe-workspace_serena', ToolName: 'replace_content', Arguments: { relative_path: '.env' } }),
      claude('Read', { file_path: '/repo/.env' }),
    ]) {
      const result = evaluateGuard(stdin);
      expect(result.decision).toBe('deny');
      expect(result.reason).toContain('.env');
    }
  });

  it('allows .env.example and regular files', () => {
    expect(evaluateGuard(agy('read_file', { Path: '/repo/.env.example' }))).toEqual({});
    expect(
      evaluateGuard(
        agy('call_mcp_tool', {
          ServerName: 'poe-workspace_serena',
          ToolName: 'replace_content',
          Arguments: { relative_path: '.env.example' },
        }),
      ),
    ).toEqual({});
    expect(evaluateGuard(claude('Read', { file_path: '/repo/.env.example' }))).toEqual({});
    expect(evaluateGuard(agy('edit_file', { Path: '/repo/packages/core/src/rank.ts' }))).toEqual({});
  });

  it('denies shell commands referencing .env or .env.* while allowing .env.example', () => {
    for (const command of [
      'cat .env',
      String.raw`Get-Content .\.env`,
      'type .env.local',
      'node --env-file=.env script.js',
      'cat .env.example .env',
      'cat .env*',
    ]) {
      expect(evaluateGuard(agy('run_command', { CommandLine: command })).decision, command).toBe('deny');
      expect(evaluateGuard(claude('Bash', { command })).decision, command).toBe('deny');
    }
    expect(evaluateGuard(agy('run_command', { CommandLine: 'cat .env.example' }))).toEqual({});
    expect(evaluateGuard(agy('run_command', { CommandLine: String.raw`Get-Content .\.env.example` }))).toEqual({});
    expect(evaluateGuard(agy('run_command', { CommandLine: 'pnpm sync' }))).toEqual({});
  });

  it('denies destructive shell commands', () => {
    for (const command of [
      'git reset --hard',
      'git reset --hard HEAD~1',
      'git -C repo reset --hard',
      'git status && git reset --hard',
      'git clean -fd',
      'git -C repo clean -xdf',
      'rm -rf dist',
      'rm -fr /tmp/dir',
      'rm -r -f build',
      'rm --recursive --force build',
      'Remove-Item -Recurse -Force dist',
      'remove-item dist -force -recurse',
    ]) {
      expect(evaluateGuard(agy('run_command', { CommandLine: command })).decision, command).toBe('deny');
      expect(evaluateGuard(claude('Bash', { command })).decision, command).toBe('deny');
    }
  });

  it('allows safe shell commands and non-destructive git subcommands', () => {
    for (const command of [
      'git status',
      'git reset --soft HEAD~1',
      'git commit -m "chore: clean up"',
      'rm temp.txt',
      'Remove-Item temp.txt',
      'pnpm check',
    ]) {
      expect(evaluateGuard(agy('run_command', { CommandLine: command })), command).toEqual({});
    }
  });

  it('returns {} on invalid JSON', () => {
    expect(evaluateGuard('garbage')).toEqual({});
  });
});
