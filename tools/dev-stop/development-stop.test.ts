import nodePath from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_PORT,
  ownAncestry,
  parseListenerJson,
  parsePort,
  parsePowerShellJson,
  planStop,
  type ProcessInfo,
  windowsTool,
} from './development-stop';

const ROOT = String.raw`E:\Projects\poe`;
const NONE = new Set<number>();

const VITE_NODE: ProcessInfo = {
  pid: 16,
  ppid: 15,
  commandLine: String.raw`node "E:\Projects\poe\node_modules\.bin\\..\vite\bin\vite.js" --config packages/web/vite.config.ts`,
};

/** The chain observed under a background `pnpm dev` on Windows, harness shell included. */
const CHAIN: readonly ProcessInfo[] = [
  { pid: 1, ppid: 0, commandLine: String.raw`C:\Users\me\.local\bin\claude.exe` },
  { pid: 10, ppid: 1, commandLine: 'bash -c "pnpm dev --port 5199"' },
  { pid: 11, ppid: 10, commandLine: String.raw`"C:\Program Files\Git\usr\bin\sh.exe" /c/Users/me/npm/pnpm dev --port 5199` },
  { pid: 12, ppid: 11, commandLine: String.raw`C:\Users\me\npm\node_modules\pnpm\pnpm.exe dev --port 5199` },
  { pid: 13, ppid: 12, commandLine: String.raw`cmd.exe /d /c ""C:\pnpm\12.5.1\bin\pnpm.cmd" dev --port 5199"` },
  { pid: 14, ppid: 13, commandLine: String.raw`"C:\pnpm\12.5.1\pnpm.exe" dev --port 5199` },
  { pid: 15, ppid: 14, commandLine: 'cmd.exe /d /s /c vite --config packages/web/vite.config.ts "--port" "5199"' },
  VITE_NODE,
];

describe('parsePort', () => {
  it('defaults to the vite.config.ts port', () => {
    expect(parsePort([])).toBe(DEFAULT_PORT);
  });

  it('reads --port <n> and --port=<n>', () => {
    expect(parsePort(['--port', '5199'])).toBe(5199);
    expect(parsePort(['--port=5174'])).toBe(5174);
  });

  it('rejects a port that is not an integer in range', () => {
    expect(() => parsePort(['--port'])).toThrow(/--port/);
    expect(() => parsePort(['--port', 'abc'])).toThrow(/"abc"/);
    expect(() => parsePort(['--port=70000'])).toThrow(/"70000"/);
  });
});

describe('planStop', () => {
  it('is idle when nothing listens', () => {
    expect(planStop([], CHAIN, ROOT, NONE)).toEqual({ kind: 'idle' });
  });

  it('climbs from Vite to pnpm dev and no higher', () => {
    expect(planStop([16], CHAIN, ROOT, NONE)).toEqual({ kind: 'kill', roots: [14] });
  });

  it('stops at the script shell when pnpm dev is gone and its PID is free', () => {
    const orphaned = CHAIN.filter((info) => info.pid !== 14);
    expect(planStop([16], orphaned, ROOT, NONE)).toEqual({ kind: 'kill', roots: [15] });
  });

  it('climbs a POSIX chain through sh -c vite to pnpm dev', () => {
    // `ps -o args=` prints argv joined by spaces, with no quotes.
    const posix: ProcessInfo[] = [
      { pid: 50, ppid: 1, commandLine: 'node /home/me/.local/share/pnpm/pnpm.cjs dev' },
      { pid: 51, ppid: 50, commandLine: 'sh -c vite --config packages/web/vite.config.ts' },
      { pid: 52, ppid: 51, commandLine: 'node /home/me/poe/node_modules/.bin/../vite/bin/vite.js --config packages/web/vite.config.ts' },
    ];
    expect(planStop([52], posix, '/home/me/poe', NONE)).toEqual({ kind: 'kill', roots: [50] });
  });

  it('reads the real Windows forms: quoted cmd.exe path, extra cmd switches, pnpm store path', () => {
    const real = CHAIN.map((info) => {
      if (info.pid === 15) {return { ...info, commandLine: String.raw`"C:\WINDOWS\system32\cmd.exe" /d /s /c vite --config x` };}
      return info.pid === 14 ? { ...info, commandLine: String.raw`"C:\pnpm\bin\\..\node_modules\pnpm\pnpm.exe"   dev --port 5199` } : info;
    });
    expect(planStop([16], real, ROOT, NONE)).toEqual({ kind: 'kill', roots: [14] });
  });

  it('accepts pnpm run dev and node running pnpm.cjs dev as the root', () => {
    for (const commandLine of ['pnpm run dev', String.raw`node C:\npm\pnpm\bin\pnpm.cjs dev`, 'node --no-warnings pnpm.mjs run dev']) {
      const chain = CHAIN.map((info) => (info.pid === 14 ? { ...info, commandLine } : info));
      expect(planStop([16], chain, ROOT, NONE)).toEqual({ kind: 'kill', roots: [14] });
    }
  });

  it('stops at the first pnpm dev even when its parent also looks like pnpm dev', () => {
    const nested = CHAIN.map((info) => (info.pid === 13 ? { ...info, commandLine: 'pnpm dev --port 5199' } : info));
    expect(planStop([16], nested, ROOT, NONE)).toEqual({ kind: 'kill', roots: [14] });
  });

  it('never climbs into a shell that runs pnpm dev beside other commands', () => {
    for (const commandLine of ['bash -c "pnpm dev & pnpm test"', 'cmd /c "pnpm dev && pnpm test"', 'cmd.exe /d /s /c vite & pnpm test']) {
      // The shell is the script shell's parent: no pnpm dev between it and Vite.
      const chain: ProcessInfo[] = [
        { pid: 30, ppid: 1, commandLine },
        { pid: 15, ppid: 30, commandLine: 'cmd.exe /d /s /c vite --config packages/web/vite.config.ts' },
        VITE_NODE,
      ];
      expect(planStop([16], chain, ROOT, NONE)).toEqual({ kind: 'kill', roots: [15] });
    }
  });

  it('never climbs into a shell whose vite command is followed by another on a new line', () => {
    const chain: ProcessInfo[] = [
      { pid: 30, ppid: 1, commandLine: 'sh -c vite --config packages/web/vite.config.ts\npnpm test' },
      { ...VITE_NODE, ppid: 30 },
    ];
    expect(planStop([16], chain, ROOT, NONE)).toEqual({ kind: 'kill', roots: [16] });
  });

  it('does not take a workspace runner such as pnpm -r --parallel dev as the root', () => {
    const recursive: ProcessInfo[] = [
      { pid: 40, ppid: 1, commandLine: 'bash -c "pnpm -r --parallel dev"' },
      { pid: 41, ppid: 40, commandLine: String.raw`C:\pnpm\pnpm.exe -r --parallel dev` },
      { pid: 15, ppid: 41, commandLine: 'cmd.exe /d /s /c vite --config packages/web/vite.config.ts' },
      VITE_NODE,
    ];
    expect(planStop([16], recursive, ROOT, NONE)).toEqual({ kind: 'kill', roots: [15] });
    const filtered = recursive.map((info) =>
      info.pid === 41 ? { ...info, commandLine: 'pnpm --filter @poe/web dev' } : info,
    );
    expect(planStop([16], filtered, ROOT, NONE)).toEqual({ kind: 'kill', roots: [15] });
  });

  it('stops below a reused PID whose process started after its child', () => {
    // Each process started in PID order; pnpm 14 is gone, and Windows gave its
    // PID to another checkout's later `pnpm dev`.
    const timed = CHAIN.map((info) => ({ ...info, started: info.pid * 1000 }));
    const reused = timed.map((info) =>
      info.pid === 14 ? { pid: 14, ppid: 1, commandLine: 'pnpm dev', started: 99_000 } : info,
    );
    expect(planStop([16], reused, ROOT, NONE)).toEqual({ kind: 'kill', roots: [15] });
  });

  it('ends the climb on a ppid cycle', () => {
    // A reused PID 16 as the script shell's ppid closes the loop 16 → 15 → 16.
    const cyclic = CHAIN.map((info) => (info.pid === 15 ? { ...info, ppid: 16 } : info));
    expect(planStop([16], cyclic, ROOT, NONE)).toEqual({ kind: 'kill', roots: [15] });
  });

  it('stops at a parent that is not part of a pnpm dev chain', () => {
    const interactive = CHAIN.map((info) => (info.pid === 14 ? { ...info, commandLine: 'bash --login -i' } : info));
    expect(planStop([16], interactive, ROOT, NONE)).toEqual({ kind: 'kill', roots: [15] });
  });

  it('never climbs into a protected PID', () => {
    expect(planStop([16], CHAIN, ROOT, new Set([14]))).toEqual({ kind: 'kill', roots: [15] });
  });

  it('matches the checkout path case- and separator-insensitively', () => {
    expect(planStop([16], CHAIN, 'e:/projects/POE', NONE)).toMatchObject({ kind: 'kill' });
  });

  it("refuses another worktree's Vite", () => {
    const plan = planStop([16], CHAIN, String.raw`E:\Projects\poe-other`, NONE);
    expect(plan.kind).toBe('refuse');
    expect(plan).toHaveProperty('reason', expect.stringContaining('PID 16 is not this checkout'));
  });

  it('refuses a listener that is not Vite', () => {
    const other = [{ pid: 50, ppid: 1, commandLine: String.raw`E:\Projects\poe\node_modules\x\server.exe` }];
    expect(planStop([50], other, ROOT, NONE)).toMatchObject({ kind: 'refuse' });
  });

  it('refuses a listener missing from the process table', () => {
    const plan = planStop([99], CHAIN, ROOT, NONE);
    expect(plan.kind).toBe('refuse');
    expect(plan).toHaveProperty('reason', expect.stringContaining('PID 99'));
  });
});

describe('ownAncestry', () => {
  it('protects the caller and every live ancestor', () => {
    expect(ownAncestry(CHAIN, 13)).toEqual(new Set([13, 12, 11, 10, 1, 0]));
  });

  it('ends on a ppid cycle', () => {
    const cyclic = [
      { pid: 5, ppid: 6, commandLine: 'a' },
      { pid: 6, ppid: 5, commandLine: 'b' },
    ];
    expect(ownAncestry(cyclic, 5)).toEqual(new Set([5, 6]));
  });

  it('keeps a dev:stop run from inside the chain from killing its caller', () => {
    // dev:stop runs as a child of the pnpm at 14, so the climb stops below it.
    const inside = [...CHAIN, { pid: 20, ppid: 14, commandLine: 'node tools/dev-stop/development-stop.ts' }];
    expect(planStop([16], inside, ROOT, ownAncestry(inside, 20))).toEqual({ kind: 'kill', roots: [15] });
  });
});

describe('parseListenerJson', () => {
  it('reads [], the real query\'s free-port answer, as no listener', () => {
    expect(parseListenerJson(JSON.parse('[]'))).toEqual([]);
  });

  it('reads null as no listener', () => {
    expect(parseListenerJson(JSON.parse('null'))).toEqual([]);
  });

  it('reads one listener as an array', () => {
    expect(parseListenerJson(JSON.parse('[1708]'))).toEqual([1708]);
  });

  it('reads one listener as a bare number, which ConvertTo-Json can print', () => {
    expect(parseListenerJson(JSON.parse('1708'))).toEqual([1708]);
  });

  it('reads several listeners', () => {
    expect(parseListenerJson(JSON.parse('[1708,2210]'))).toEqual([1708, 2210]);
  });

  it.each(['"x"', '{}', '[1.5]', '["1708"]'])('throws on %s and names the value', (json) => {
    expect(() => parseListenerJson(JSON.parse(json))).toThrow(json);
  });
});

describe('parsePowerShellJson', () => {
  it('reads a command line that holds raw control characters, and keeps them', () => {
    const commandLine = 'node\u{1} a\tb \u{1B}[0m\u{1F}';
    const out = `{"listeners":[1708],"processes":[{"pid":1708,"ppid":4,"commandLine":"${commandLine}"}]}\r\n`;
    expect(() => JSON.parse(out) as unknown).toThrow(/control character/);
    expect(parsePowerShellJson(out)).toEqual({ listeners: [1708], processes: [{ pid: 1708, ppid: 4, commandLine }] });
  });

  it('reads valid JSON unchanged', () => {
    const json = String.raw`{"commandLine":"say \"hi\"\n","pid":1}`;
    expect(parsePowerShellJson(json)).toEqual(JSON.parse(json));
  });

  it('reads the free-port answer with its trailing line break', () => {
    expect(parseListenerJson(parsePowerShellJson('[]\r\n'))).toEqual([]);
  });
});

describe('windowsTool', () => {
  const systemRoot = String.raw`C:\Windows`;

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves under System32 of SystemRoot, so PATH cannot shadow it', () => {
    vi.stubEnv('SystemRoot', systemRoot);
    expect(windowsTool('taskkill.exe')).toBe(nodePath.join(systemRoot, 'System32', 'taskkill.exe'));
    expect(windowsTool('powershell.exe', 'WindowsPowerShell')).toBe(
      nodePath.join(systemRoot, 'System32', 'WindowsPowerShell', 'powershell.exe'),
    );
  });

  it.each([undefined, ''])('falls back to the bare name for the PATH lookup when SystemRoot is %j', (root) => {
    vi.stubEnv('SystemRoot', root);
    expect(windowsTool('taskkill.exe')).toBe('taskkill.exe');
    expect(windowsTool('powershell.exe', 'WindowsPowerShell')).toBe('powershell.exe');
  });
});
