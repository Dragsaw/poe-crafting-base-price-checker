import { run } from '../deferred-issues/deferred-issues.ts';
import type { Result } from './result.ts';

function git(repositoryRoot: string, arguments_: readonly string[]): Result<string> {
  const { status, stdout, stderr } = run('git', ['-C', repositoryRoot, ...arguments_]);
  return status === 0 ? { ok: true, value: stdout } : { ok: false, error: `git ${arguments_.join(' ')} failed: ${stderr.trim()}` };
}

/** The text of a file at `HEAD`, or `undefined` when that commit does not have it. `path` is relative, with `/`. */
export function readAtHead(repositoryRoot: string, path: string): Result<string | undefined> {
  const listed = git(repositoryRoot, ['ls-tree', '--name-only', 'HEAD', '--', path]);
  if (!listed.ok) {
    return listed;
  }
  return listed.value.trim() === '' ? { ok: true, value: undefined } : git(repositoryRoot, ['show', `HEAD:${path}`]);
}
