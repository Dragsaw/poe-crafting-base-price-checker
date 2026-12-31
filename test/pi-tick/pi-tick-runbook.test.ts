import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { OPS_PI, readText, type RunResult, Sandbox, seedTickRepos, writeLine } from '../pi-tick-sandbox.ts';

const TICK = path.join(OPS_PI, 'tick.sh');
const RATES = 'data/currencies.json';
const ROOT_OUTPUTS = ['data/dataset.json', 'data/sync-progress.json', 'data/sync-report.json'];
const JEWEL_OUTPUTS = ['data/rare-jewels/dataset.json', 'data/rare-jewels/sync-progress.json', 'data/rare-jewels/sync-report.json'];
const RESET = 'git reset --hard origin/master';
const SAVED = 'poe-sync-recovery';
const SUBJECT = 'chore(data): sync dataset';

/** The first `sh` block after the bold `title` that holds `content`, as an operator pastes it. */
function runbookBlock(title: string, content: string): string {
  const [, section = ''] = readText(OPS_PI, 'README.md').split(`\n**${title}.**`, 2);
  const blocks = section.matchAll(/^ *```sh\n([\s\S]*?)\n *```$/gm).map(([, block = '']) => block);
  const found = blocks.find((block) => block.includes(content));
  expect(found, `${title}: ${content}`).toBeDefined();
  return found ?? '';
}

/** Stops the block in place of `line`, as a dropped connection does. */
function stopAt(block: string, line: string): string {
  expect(block.split(line)).toHaveLength(2);
  return block.replace(line, () => 'exit 9');
}

function write(cwd: string, files: readonly string[], value: string): void {
  for (const file of files) {
    mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    writeLine(cwd, file, `{"v":"${value}"}`);
  }
}

const lastLine = (result: RunResult): string => result.stdout.trim().split('\n').at(-1) ?? '';
const all = (files: readonly string[], value: string): string[] => files.map(() => `{"v":"${value}"}`);

describe.skipIf(process.platform === 'win32')('the rebase conflict block of ops/pi/README.md', { timeout: 60_000 }, () => {
  let sandbox: Sandbox;
  let remote = '';
  let pc = '';
  let pi = '';

  const git = (cwd: string, ...arguments_: string[]): string => sandbox.git(cwd, ...arguments_);
  const tick = (): RunResult => sandbox.run('bash', [TICK, pi]);
  const paste = (block: string): RunResult => sandbox.run('bash', ['-c', block.replaceAll('<repo-dir>', () => pi)]);
  const recover = (): RunResult => paste(runbookBlock('Rebase conflict', RESET));
  const finish = (): RunResult => paste(runbookBlock('Finish a stopped recovery', RESET));
  const stopped = (line: string): RunResult => paste(stopAt(runbookBlock('Rebase conflict', RESET), line));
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
    expect(lastLine(result)).toMatch(/^RECOVERED/);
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

    git(pi, 'remote', 'set-url', 'origin', remote);
    expect(lastLine(finish())).toBe('START AGAIN');
    expectRecovered();
    expect(inCheckout([...ROOT_OUTPUTS, ...JEWEL_OUTPUTS])).toEqual(all([...ROOT_OUTPUTS, ...JEWEL_OUTPUTS], 'pi'));
  });

  it('keeps all three files of the Pi when each host changed another one', () => {
    pcPublishes(['data/sync-progress.json']);
    const before = readText(pi, 'data/sync-progress.json');
    write(pi, ['data/dataset.json'], 'pi');
    expectRecovered();
    expect(inCheckout(['data/dataset.json'])).toEqual(all([''], 'pi'));
    expect(readText(pi, 'data/sync-progress.json')).toBe(before);
  });

  /** A rebase that stopped on the rates, before the Pi's commit of the jewels files; sync then wrote them anew. */
  function stopRebaseBeforeJewels(): string {
    pcPublishes([RATES]);
    commit(pi, [RATES], 'committed');
    commit(pi, JEWEL_OUTPUTS, 'committed');
    const tip = git(pi, 'rev-parse', 'HEAD');
    expect(sandbox.run('git', ['pull', '--rebase', 'origin', 'master'], { cwd: pi }).status).not.toBe(0);
    write(pi, [...ROOT_OUTPUTS, ...JEWEL_OUTPUTS], 'after-the-stop');
    expect(sandbox.run('git', ['rebase', '--abort'], { cwd: pi }).status).not.toBe(0);
    return tip;
  }

  function expectNewestFiles(): void {
    const files = [...ROOT_OUTPUTS, ...JEWEL_OUTPUTS];
    expect(inCheckout(files)).toEqual(all(files, 'after-the-stop'));
    expect(git(pi, 'rev-parse', 'HEAD')).toBe(git(remote, 'rev-parse', 'master'));
  }

  it('aborts a rebase that untracked sync files block, and names the old commit', () => {
    const tip = stopRebaseBeforeJewels();
    const result = recover();
    expect(result.status, result.output).toBe(0);
    expect(result.stdout).toContain(`the Pi was at commit ${tip}`);
    expectNewestFiles();
  });

  it.each([
    ['before the save of a stopped rebase', 'mv "$keep/rebase.part" "$keep/rebase"', 'START AGAIN'],
    ['before the removal of the untracked files', 'git ls-files -z --others -- $outputs | xargs -0 -r rm --', 'START AGAIN'],
    ['before the abort', 'git rebase --abort', 'START AGAIN'],
    ['between the abort and the copy back', 'cp -r "$keep/rebase/." .', 'START AGAIN'],
    ['before the save of all files', 'mv "$keep/all.part" "$keep/all"', 'START AGAIN'],
    ['before the reset', RESET, 'RECOVERED'],
    ['between the reset and the copy back', 'cp -r "$keep/all/." .', 'RECOVERED'],
  ])('finishes a recovery that stopped %s', (_place, line, ending) => {
    stopRebaseBeforeJewels();
    expect(stopped(line).status).toBe(9);

    const statusBefore = git(pi, 'status', '--porcelain');
    const second = recover();
    expect(second.status).toBe(1);
    expect(second.output).toContain('STOP:');
    expect(git(pi, 'status', '--porcelain')).toBe(statusBefore);

    const result = finish();
    expect(result.status, result.output).toBe(0);
    expect(lastLine(result)).toMatch(new RegExp(`^${ending}`));
    if (ending === 'START AGAIN') {
      expectRecovered();
    }
    expectNewestFiles();
  });

  it('does not copy an old recovery over newer files', () => {
    pcPublishes(ROOT_OUTPUTS);
    write(pi, ROOT_OUTPUTS, 'pi');
    expectRecovered();
    write(pi, ROOT_OUTPUTS, 'newer');
    expect(recover().status).toBe(1);
    expect(lastLine(finish())).toBe('START AGAIN');
    expect(existsSync(path.join(sandbox.work, SAVED))).toBe(false);
    expect(inCheckout(ROOT_OUTPUTS)).toEqual(all(ROOT_OUTPUTS, 'newer'));
  });

  it('copies the sync files of both profiles aside', () => {
    write(pi, [...ROOT_OUTPUTS, ...JEWEL_OUTPUTS], 'pi');
    const result = paste(runbookBlock('Copy the sync files aside', 'mktemp'));
    expect(result.status, result.output).toBe(0);
    const name = /^COPIED to .*(poe-sync-aside-\w+)$/.exec(lastLine(result))?.[1] ?? '';
    const aside = path.join(sandbox.work, name);
    const files = [...ROOT_OUTPUTS, ...JEWEL_OUTPUTS];
    expect(files.map((file) => readText(aside, file).trim())).toEqual(all(files, 'pi'));
  });
});
