import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

import { SYNC_PROFILE_ENV_VAR } from '../rare-jewels/profile-selection.ts';

const SCRIPT = fileURLToPath(new URL('auth-status.ts', import.meta.url));

interface Run {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function runUnder(profile: string): Promise<Run> {
  return new Promise((resolve) => {
    const child = execFile(
      process.execPath,
      [SCRIPT],
      { encoding: 'utf8', env: { ...process.env, [SYNC_PROFILE_ENV_VAR]: profile } },
      (_error, stdout, stderr) => {
        resolve({ code: child.exitCode, stdout, stderr });
      },
    );
  });
}

// A cold child process outruns the 5 s default when other test runs load the machine.
it('an unknown profile: the process exits 1 with the allowed values on stderr (E01-REQ-04)', async () => {
  const { code, stdout, stderr } = await runUnder('x');

  expect(code).toBe(1);
  expect(stderr).toContain('crafting-bases and rare-jewels');
  expect(stdout).toBe('');
}, 30_000);
