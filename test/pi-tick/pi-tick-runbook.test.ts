import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { OPS_PI, readText, type RunResult, Sandbox, seedTickRepos, writeLine } from '../pi-tick-sandbox.ts';

const TICK = path.join(OPS_PI, 'tick.sh');
const RATES = 'data/currencies.json';
const ROOT_OUTPUTS = ['data/dataset.json', 'data/sync-progress.json', 'data/sync-report.json'];
const JEWEL_OUTPUTS = ['data/rare-jewels/dataset.json', 'data/rare-jewels/sync-progress.json', 'data/rare-jewels/sync-report.json'];
const SUBJECT = 'chore(data): sync dataset';

/** The first `sh` block after `**Rebase conflict.**`, as an operator pastes it. */
function rebaseConflictBlock(checkout: string): string {
  const [, section = ''] = readText(OPS_PI, 'README.md').split('\n**Rebase conflict.**', 2);
  const block = /^ *```sh\n([\s\S]*?)\n *```$/m.exec(section)?.[1] ?? '';
  expect(block).toContain('git reset --hard origin/master');
  return block.replaceAll('<repo-dir>', () => checkout);
}

function write(cwd: string, files: readonly string[], value: string): void {
  for (const file of files) {
    mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    writeLine(cwd, file, `{"v":"${value}"}`);
  }
}

const all = (files: readonly string[], value: string): string[] => files.map(() => `{"v":"${value}"}`);

describe.skipIf(process.platform === 'win32')('the rebase conflict block of ops/pi/README.md', { timeout: 60_000 }, () => {
  let sandbox: Sandbox;
  let remote = '';
  let pc = '';
  let pi = '';

  const git = (cwd: string, ...arguments_: string[]): string => sandbox.git(cwd, ...arguments_);
  const tick = (): RunResult => sandbox.run('bash', [TICK, pi]);
  const recover = (): RunResult => sandbox.run('bash', ['-c', rebaseConflictBlock(pi)]);
  const onRemote = (files: readonly string[]): string[] => files.map((file) => git(remote, 'show', `master:${file}`));
  const inCheckout = (files: readonly string[]): string[] => files.map((file) => readText(pi, file).trim());

  function commit(cwd: string, files: readonly string[], value: string): void {
    write(cwd, files, value);
    git(cwd, 'add', '--', ...files);
    git(cwd, 'commit', '-q', '-m', SUBJECT);
  }

  function pcPublishes(files: readonly string[]): void {
    commit(pc, files, 'pc');
    git(pc, 'push', '-q', 'origin', 'master');
  }

  function expectRecovered(): void {
    const result = recover();
    expect(result.status, result.output).toBe(0);
    expect(result.stdout.trim().split('\n').at(-1)).toMatch(/^RECOVERED/);
    expect(git(pi, 'rev-parse', 'HEAD')).toBe(git(remote, 'rev-parse', 'master'));
  }

  beforeEach(() => {
    sandbox = new Sandbox();
    ({ remote, pc, pi } = seedTickRepos(sandbox, [...ROOT_OUTPUTS, RATES]));
  });

  afterEach(() => {
    sandbox.dispose();
  });

  it('publishes the Pi data after ticks that failed on a conflict', () => {
    pcPublishes(ROOT_OUTPUTS);
    write(pi, ROOT_OUTPUTS, 'pi');
    expect(tick().status).toBe(4);
    expect(tick().status).toBe(4);
    expectRecovered();
    const result = tick();
    expect(result.status, result.output).toBe(0);
    expect(onRemote(ROOT_OUTPUTS)).toEqual(all(ROOT_OUTPUTS, 'pi'));
  });

  it('keeps rare-jewels files that the Pi never committed and the remote now has', () => {
    pcPublishes(JEWEL_OUTPUTS);
    write(pi, JEWEL_OUTPUTS, 'pi');
    expectRecovered();
    expect(inCheckout(JEWEL_OUTPUTS)).toEqual(all(JEWEL_OUTPUTS, 'pi'));
  });

  it('keeps the unpublished commits of both profiles', () => {
    pcPublishes(ROOT_OUTPUTS);
    commit(pi, ROOT_OUTPUTS, 'pi');
    commit(pi, JEWEL_OUTPUTS, 'pi');
    expectRecovered();
    expect(inCheckout([...ROOT_OUTPUTS, ...JEWEL_OUTPUTS])).toEqual(all([...ROOT_OUTPUTS, ...JEWEL_OUTPUTS], 'pi'));
    expect(tick().status).toBe(3);
  });

  it('keeps what sync wrote after a rebase stopped, and no conflict marker', () => {
    commit(pc, [RATES, 'data/sync-report.json'], 'pc');
    git(pc, 'push', '-q', 'origin', 'master');
    commit(pi, [RATES, ...ROOT_OUTPUTS], 'committed');
    expect(sandbox.run('git', ['pull', '--rebase', 'origin', 'master'], { cwd: pi }).status).not.toBe(0);
    expect(existsSync(path.join(pi, '.git/rebase-merge'))).toBe(true);
    expect(readText(pi, 'data/sync-report.json')).toContain('<<<<<<<');
    const written = ['data/dataset.json', ...JEWEL_OUTPUTS];
    write(pi, written, 'after-the-stop');

    expectRecovered();
    expect(existsSync(path.join(pi, '.git/rebase-merge'))).toBe(false);
    expect(inCheckout(written)).toEqual(all(written, 'after-the-stop'));
    expect(inCheckout(['data/sync-progress.json', 'data/sync-report.json'])).toEqual(all(['', ''], 'committed'));
  });

  it('changes nothing when the fetch fails', () => {
    commit(pi, ROOT_OUTPUTS, 'pi');
    write(pi, JEWEL_OUTPUTS, 'pi');
    const before = git(pi, 'rev-parse', 'HEAD');
    git(pi, 'remote', 'set-url', 'origin', path.join(sandbox.work, 'missing.git'));
    const result = recover();
    expect(result.status).not.toBe(0);
    expect(result.output).toContain('saving the sync files');
    expect(result.output).not.toContain('RECOVERED');
    expect(git(pi, 'rev-parse', 'HEAD')).toBe(before);
    expect(inCheckout([...ROOT_OUTPUTS, ...JEWEL_OUTPUTS])).toEqual(all([...ROOT_OUTPUTS, ...JEWEL_OUTPUTS], 'pi'));
  });
});
