import { fileURLToPath } from 'node:url';

import type { ClockPort, FilesystemPort } from '@poe/contracts';

import { describeSearchLimits } from './search-limits.ts';
import { readRecordedLimits, readRecordedOutcome } from './status-file.ts';
import { writeStderr } from '../chunk/run-chunk.ts';
import { loadPenaltyMemory } from '../chunk/run-chunk/pause-deferral.ts';
import type { PenaltyMemory } from '../chunk/run-chunk/pause-deferral.ts';
import type { ProfileFiles } from '../chunk/sync-profile.ts';
import { isInvokedDirectly } from '../entry/is-invoked-directly.ts';
import { parseSyncProfileName, SYNC_PROFILE_PATHS } from '../rare-jewels/profile-selection.ts';
import { createNodeFilesystemPort, systemClock } from '../shell.ts';
import { AUTH_HOLD_OFF_MS } from '../trade/auth-settle.ts';
import { createSessionAuth } from '../trade/session-auth.ts';
import type { SessionAuthState } from '../trade/session-auth.ts';

const PREFIX = 'pnpm sync:auth-status:';
const ENV_PATH = '.env';

export interface AuthStatusDependencies {
  readonly fs: FilesystemPort;
  readonly clock: ClockPort;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly stdout: (line: string) => void;
  /** Defaults to the process stderr. */
  readonly stderr?: (line: string) => void;
  /** Decides which progress file counts as the own one. Defaults to the selected profile. */
  readonly profile?: ProfileFiles;
}

function describeCookie(state: SessionAuthState): string {
  if (state.kind !== 'unauthenticated') {
    return 'present, valid';
  }
  return state.reason === 'absent' ? 'absent' : 'present, malformed';
}

function describeHoldOff({ authHoldOffUntil: until, faults }: PenaltyMemory, now: string): string {
  const parts: string[] = [];
  if (until !== undefined) {
    const untilMs = Date.parse(until);
    // A past time can be the record of a challenge, which was not written 24 h before (AD-30).
    const written = new Date(untilMs - AUTH_HOLD_OFF_MS).toISOString();
    parts.push(Date.parse(now) < untilMs ? `until ${until} (written ${written}), active` : `until ${until}, past`);
  }
  // A sync refuses such a file, so the hold-off in it is unknown, not absent.
  parts.push(...faults.map(({ path }) => `unreadable ${path}`));
  return parts.length === 0 ? 'none' : parts.join('; ');
}

async function lastModifiedOf(fs: FilesystemPort, path: string): Promise<string | undefined> {
  try {
    return await fs.lastModifiedAt(path);
  } catch {
    return undefined;
  }
}

/** A rotation after the record means the outcome was about an older cookie. */
async function describeLast(fs: FilesystemPort): Promise<string> {
  const recorded = await readRecordedOutcome(fs);
  if (recorded === undefined) {
    return 'none recorded';
  }
  const described = `${recorded.at} ${recorded.command}: ${recorded.line}`;
  const changed = await lastModifiedOf(fs, ENV_PATH);
  const isOlder = changed !== undefined && Date.parse(changed) > Date.parse(recorded.at);
  return isOlder ? `${described} (before the last .env change)` : described;
}

export async function authStatusCommand(dependencies: AuthStatusDependencies): Promise<number> {
  const { fs, clock, env, stdout, stderr = writeStderr } = dependencies;
  const selected = parseSyncProfileName(env);
  if (!selected.ok) {
    stderr(`${PREFIX} ${selected.message}`);
    return 1;
  }
  const paths = dependencies.profile?.paths ?? SYNC_PROFILE_PATHS[selected.name];
  const holder = createSessionAuth(env);
  const print = (text: string): void => {
    stdout(`${PREFIX} ${holder.redact(text)}`);
  };
  const limits = await readRecordedLimits(fs);
  print(`cookie: ${describeCookie(holder.state)}`);
  print(`hold-off: ${describeHoldOff(await loadPenaltyMemory(fs, paths.progress), clock.now())}`);
  print(`last outcome: ${await describeLast(fs)}`);
  print(`profile: ${selected.name}`);
  print(`search limits: ${limits === undefined ? 'none recorded' : describeSearchLimits(limits)}`);
  return 0;
}

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

if (isInvokedDirectly(import.meta.url)) {
  try {
    process.exitCode = await authStatusCommand({
      fs: createNodeFilesystemPort(REPO_ROOT),
      clock: systemClock,
      env: process.env,
      stdout: (line) => process.stdout.write(`${line}\n`),
    });
  } catch (error) {
    process.stderr.write(`${PREFIX} ${String(error)}\n`);
    // `process.exitCode`, not `process.exit(1)`: an immediate exit truncates a piped stderr write.
    process.exitCode = 1;
  }
}
