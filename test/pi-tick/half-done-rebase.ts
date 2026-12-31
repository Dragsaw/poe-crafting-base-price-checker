import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect } from 'vitest';

import { OPS_PI, readText, type RunResult, Sandbox, seedTickRepos, writeLine } from '../pi-tick-sandbox.ts';

const TICK = path.join(OPS_PI, 'tick.sh');
export const RATES = 'data/currencies.json';
export const DATASET = 'data/dataset.json';
export const PROGRESS = 'data/sync-progress.json';
export const REPORT = 'data/sync-report.json';
export const ROOT_OUTPUTS = [DATASET, PROGRESS, REPORT];
export const JEWEL_OUTPUTS = ['data/rare-jewels/dataset.json', 'data/rare-jewels/sync-progress.json', 'data/rare-jewels/sync-report.json'];
/** Steps of the script, to stop at. */
export const PUT_FILE = '  mv -f -- "$tmp" "$file"\n';
export const RESTORE_OTHERS = '  git restore --source="refs/heads/$BRANCH" --staged --worktree -- "${others[@]}"\n';
export const QUIT = '  git rebase --quit\n';
const MARKER = '<<<<<<<';

/** Each file gets its own content, because the tick compares by content. */
export const contentOf = (file: string, value: string): string => `{"v":"${value} ${file}"}`;

/** A progress file whose `completed` list the tick emptied. */
export const clearedOf = (value: string, file = PROGRESS): string => JSON.stringify({ v: `${value} ${file}`, completed: [] }, undefined, 2);

export function write(cwd: string, files: readonly string[], value: string): void {
  for (const file of files) {
    mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    writeLine(cwd, file, contentOf(file, value));
  }
}

/** The tick sandbox with a rebase that a power cut or a timeout left in the Pi's clone. */
export class HalfDoneRebase {
  readonly sandbox = new Sandbox();
  readonly remote: string;
  readonly pc: string;
  readonly pi: string;

  constructor() {
    const repos = seedTickRepos(this.sandbox, [...ROOT_OUTPUTS, RATES]);
    this.remote = repos.remote;
    this.pc = repos.pc;
    this.pi = repos.pi;
  }

  git(...arguments_: string[]): string {
    return this.sandbox.git(this.pi, ...arguments_);
  }

  tick(environment: NodeJS.ProcessEnv = {}, script = TICK): RunResult {
    return this.sandbox.run('bash', [script, this.pi], { env: environment });
  }

  /** Runs a copy of the script that stops at one place, as a power cut does. */
  stoppedTick(line: string, replacement: string): RunResult {
    const source = readFileSync(TICK, 'utf8');
    expect(source.split(line)).toHaveLength(2);
    const script = path.join(this.sandbox.work, 'stopped-tick.sh');
    writeFileSync(script, source.replace(line, () => replacement));
    const result = this.tick({}, script);
    expect(result.status, result.output).toBe(9);
    return result;
  }

  commit(cwd: string, files: readonly string[], value: string): void {
    write(cwd, files, value);
    this.sandbox.git(cwd, 'add', '--', ...files);
    this.sandbox.git(cwd, 'commit', '-q', '-m', 'chore(data): sync dataset');
  }

  pcPublishes(files: readonly string[]): void {
    this.commit(this.pc, files, 'pc');
    this.sandbox.git(this.pc, 'push', '-q', 'origin', 'master');
  }

  /** With `-i` it stops before the first commit, with `-x false` after it, and else at a conflict. */
  rebase(...arguments_: string[]): void {
    this.git('fetch', '-q', 'origin');
    this.sandbox.run('git', ['rebase', ...arguments_, 'origin/master'], { cwd: this.pi, env: { GIT_SEQUENCE_EDITOR: 'sed -i 1ibreak' } });
    expect(this.isRebasing()).toBe(true);
  }

  /** The checkout is then the remote's side: no local commit is replayed. */
  stopBeforeTheFirstCommit(files: readonly string[] = ROOT_OUTPUTS): void {
    this.pcPublishes(['data/tracked.json']);
    this.commit(this.pi, files, 'committed');
    this.rebase('-i');
  }

  isRebasing(): boolean {
    return existsSync(path.join(this.pi, '.git/rebase-merge'));
  }

  /** The copies of unreadable files, as paths from the checkout. */
  copies(): string[] {
    const names = readdirSync(path.join(this.pi, '.git'));
    return names.filter((name) => name.startsWith('poe-tick-unreadable-')).map((name) => `.git/${name}`);
  }
}

export function expectInCheckout(pi: HalfDoneRebase, files: readonly string[], value: string): void {
  expect(files.map((file) => readText(pi.pi, file).trim())).toEqual(files.map((file) => contentOf(file, value)));
}

export function expectPublished(pi: HalfDoneRebase, files: readonly string[], value: string): void {
  expect(files.map((file) => pi.sandbox.git(pi.remote, 'show', `master:${file}`))).toEqual(files.map((file) => contentOf(file, value)));
  expectInCheckout(pi, files, value);
  expect(pi.git('rev-parse', 'master')).toBe(pi.sandbox.git(pi.remote, 'rev-parse', 'master'));
  expect(pi.git('symbolic-ref', '--short', 'HEAD')).toBe('master');
  expect(pi.git('status', '--porcelain')).toBe('');
  expect(pi.isRebasing()).toBe(false);
}

export function expectNoMarker(pi: HalfDoneRebase): void {
  const commits = pi.git('rev-list', 'master', 'origin/master').split('\n');
  expect(pi.sandbox.run('git', ['grep', '-l', MARKER, ...commits], { cwd: pi.pi }).stdout).toBe('');
  expect([...ROOT_OUTPUTS, RATES].filter((file) => readText(pi.pi, file).includes(MARKER))).toEqual([]);
}

/** The published and local progress file, as one text. */
export function expectProgress(pi: HalfDoneRebase, text: string, file = PROGRESS): void {
  expect(readText(pi.pi, file)).toBe(`${text}\n`);
  expect(pi.sandbox.git(pi.remote, 'show', `master:${file}`)).toBe(text);
}

/** The refs, the index, the state of the rebase and the text of each data file. */
function snapshot(pi: HalfDoneRebase): unknown {
  const files = [...ROOT_OUTPUTS, ...JEWEL_OUTPUTS, RATES].map((file) => path.join(pi.pi, file));
  return [
    pi.sandbox.run('git', ['symbolic-ref', '-q', 'HEAD'], { cwd: pi.pi }).stdout,
    pi.git('for-each-ref'),
    pi.git('rev-parse', 'HEAD'),
    pi.git('ls-files', '--stage'),
    pi.isRebasing(),
    files.map((file) => (existsSync(file) ? readFileSync(file, 'utf8') : 'absent')),
  ];
}

/** A tick that must exit 2 and change nothing. */
export function refusedTick(pi: HalfDoneRebase, environment: NodeJS.ProcessEnv = {}): RunResult {
  const before = snapshot(pi);
  const result = pi.tick(environment);
  expect(result.status, result.output).toBe(2);
  expect(snapshot(pi)).toEqual(before);
  expect(pi.copies()).toEqual([]);
  expect(pi.sandbox.fakeLog()).toEqual([]);
  return result;
}
