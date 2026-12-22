import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  type Check,
  type CheckName,
  type HookDependencies,
  type PathKind,
  parsePayload,
  runHook,
  selectFiles,
} from './lint-on-edit';

const ROOT = path.join(path.parse(process.cwd()).root, 'fake-repo');
const abs = (relativePath: string): string => path.join(ROOT, ...relativePath.split('/'));

const agyPayload = (name: string, arguments_: Record<string, unknown>): string =>
  JSON.stringify({ toolCall: { id: 'toolu_01', name, args: arguments_ } });

function dependenciesFor(
  entries: readonly string[],
  findings: Partial<Record<CheckName, string>> = {},
  changed: readonly string[] = [],
): HookDependencies {
  const known = new Map(
    entries.map((entry) => [abs(entry.replace(/\/$/, '')), entry.endsWith('/') ? 'directory' : 'file'] as const),
  );
  const kindOf = (absolutePath: string): PathKind => known.get(absolutePath) ?? 'missing';
  const check = (name: CheckName): Check => () => Promise.resolve(findings[name] ?? '');
  return {
    root: ROOT,
    kindOf,
    changedFiles: () => Promise.resolve(changed),
    checks: { lint: check('lint'), depcruise: check('depcruise'), crlf: check('crlf') },
    timeoutMs: 1000,
  };
}

describe('lint-on-edit Antigravity payloads', () => {
  it('reads Path, TargetFile, file_path and relative_path from toolCall.args', () => {
    expect(parsePayload(agyPayload('edit_file', { Path: '/repo/a.ts' }))).toEqual({
      format: 'antigravity',
      toolName: 'edit_file',
      path: '/repo/a.ts',
    });
    expect(parsePayload(agyPayload('replace_file_content', { TargetFile: '/repo/b.ts' }))).toEqual({
      format: 'antigravity',
      toolName: 'replace_file_content',
      path: '/repo/b.ts',
    });
    expect(parsePayload(agyPayload('mcp_serena_replace_content', { relative_path: 'a/b.ts' }))).toEqual({
      format: 'antigravity',
      toolName: 'mcp_serena_replace_content',
      path: 'a/b.ts',
    });
    expect(parsePayload(agyPayload('mcp_serena_replace_in_files', {}))?.path).toBe('');
  });

  it('matches Serena multi-file edit tools by suffix across Antigravity prefixes', async () => {
    const dependencies = dependenciesFor(['src/', 'src/a.ts', 'src/b.ts'], {}, ['src/a.ts', 'src/b.ts']);
    const renamed = parsePayload(agyPayload('mcp_serena_rename_symbol', { relative_path: 'src/a.ts' }));
    const replaced = parsePayload(agyPayload('serena_replace_in_files', { relative_path: 'src' }));
    expect(renamed).toBeDefined();
    expect(replaced).toBeDefined();
    expect(await selectFiles(renamed as NonNullable<typeof renamed>, dependencies)).toEqual(['src/a.ts', 'src/b.ts']);
    expect(await selectFiles(replaced as NonNullable<typeof replaced>, dependencies)).toEqual(['src/a.ts', 'src/b.ts']);
  });

  it('exits 0 with {} for clean or missing Antigravity edits', async () => {
    const dependencies = dependenciesFor(['tools/a.ts']);
    expect(await runHook(agyPayload('edit_file', { Path: abs('tools/a.ts') }), dependencies)).toEqual({
      code: 0,
      report: '',
      stdout: '{}',
    });
    expect(await runHook(agyPayload('edit_file', { Path: abs('tools/gone.ts') }), dependencies)).toEqual({
      code: 0,
      report: '',
      stdout: '{}',
    });
  });

  it('unwraps call_mcp_tool for Serena edit tools and skips read-only MCP calls', async () => {
    const edit = agyPayload('call_mcp_tool', {
      ServerName: 'poe-workspace_serena',
      ToolName: 'replace_content',
      Arguments: { relative_path: 'tools/a.ts' },
    });
    expect(parsePayload(edit)).toEqual({ format: 'antigravity', toolName: 'replace_content', path: 'tools/a.ts' });

    const rename = agyPayload('call_mcp_tool', {
      ServerName: 'poe-workspace_serena',
      ToolName: 'rename_symbol',
      Arguments: { relative_path: 'src/a.ts' },
    });
    const dependencies = dependenciesFor(['src/a.ts', 'src/b.ts'], {}, ['src/a.ts', 'src/b.ts']);
    const parsedRename = parsePayload(rename);
    expect(parsedRename).toBeDefined();
    expect(await selectFiles(parsedRename as NonNullable<typeof parsedRename>, dependencies)).toEqual(['src/a.ts', 'src/b.ts']);

    const readOnly = agyPayload('call_mcp_tool', {
      ServerName: 'poe-workspace_serena',
      ToolName: 'find_symbol',
      Arguments: { relative_path: 'src/a.ts' },
    });
    expect(await runHook(readOnly, dependenciesFor(['src/a.ts'], { lint: 'should not run' }))).toEqual({
      code: 0,
      report: '',
      stdout: '{}',
    });
  });

  it('exits 0 with overwriteResult JSON when an Antigravity edit has findings', async () => {
    const dependencies = dependenciesFor(['packages/a/a.ts'], { lint: 'lint text' });
    const result = await runHook(agyPayload('replace_file_content', { TargetFile: abs('packages/a/a.ts') }), dependencies);
    expect(result.code).toBe(0);
    expect(result.report).toBe('');
    const output = JSON.parse(result.stdout ?? '') as { overwriteResult?: string };
    expect(output.overwriteResult).toContain('Edit applied, but lint-on-edit found issues:\n\n');
    expect(output.overwriteResult).toContain('== lint ==\nlint text');
  });
});
