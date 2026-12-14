// Outside `data/`, because the tick commits `data/`; git-ignored, so the tick's drift guard skips it.

import type { ClockPort, FilesystemPort } from '@poe/contracts';

import type { SettleListener, SettleRecord } from '../trade/auth-settle.ts';

export const AUTH_STATUS_PATH = '.sync-auth-status.json';

export interface StatusPorts {
  readonly fs: FilesystemPort;
  readonly clock: ClockPort;
}

interface AuthStatusFile {
  readonly at: string;
  readonly command: string;
  readonly line: string;
  readonly outcome: string;
  readonly evidence?: string;
}

/** Never rejects: a failed write must not change the run's outcome or exit code. */
export async function recordSettle(
  { fs, clock }: StatusPorts,
  command: string,
  line: string,
  record: SettleRecord,
): Promise<void> {
  try {
    const status: AuthStatusFile = {
      at: clock.now(),
      command,
      line,
      outcome: record.outcome,
      ...(record.evidence !== undefined && { evidence: record.evidence }),
    };
    await fs.writeTextFile(AUTH_STATUS_PATH, `${JSON.stringify(status, undefined, 2)}\n`);
  } catch {
    // The console line already carries the outcome.
  }
}

/** The recorded line and time only; `undefined` when absent or unreadable. */
export async function readRecordedOutcome(
  fs: FilesystemPort,
): Promise<{ readonly at: string; readonly command: string; readonly line: string } | undefined> {
  try {
    const parsed: unknown = JSON.parse((await fs.readTextFile(AUTH_STATUS_PATH)) ?? '');
    if (typeof parsed !== 'object' || parsed === null) {
      return undefined;
    }
    const { at, command, line } = parsed as Record<string, unknown>;
    return typeof at === 'string' && typeof command === 'string' && typeof line === 'string'
      ? { at, command, line }
      : undefined;
  } catch {
    return undefined;
  }
}

async function printHoldOffReason(fs: FilesystemPort, command: string, print: (line: string) => void): Promise<void> {
  const recorded = await readRecordedOutcome(fs);
  print(
    recorded === undefined
      ? `${command}: hold-off reason: not recorded`
      : `${command}: hold-off reason: ${recorded.line} (recorded ${recorded.at})`,
  );
}

// Only an outcome a response or a probe settled is recorded. The others follow from `.env` and
// `sync-progress.json`, and a restart within the hold-off would overwrite the outcome behind it.
const UNRECORDED: ReadonlySet<SettleRecord['outcome']> = new Set(['absent', 'malformed', 'held-off', 'not-probed']);

export interface SettleRecorder {
  readonly onSettle: SettleListener;
  readonly flushed: () => Promise<void>;
}

/** One chain, so the reason line of a hold-off and each write keep their order. */
export function createSettleRecorder(
  ports: StatusPorts,
  command: string,
  print: (line: string) => void,
): SettleRecorder {
  let chain = Promise.resolve();
  const enqueue = (step: () => Promise<void>): void => {
    const previous = chain;
    chain = (async () => {
      await previous;
      try {
        await step();
      } catch {
        // A diagnostic step never reaches the run.
      }
    })();
  };
  return {
    onSettle: (line, record) => {
      print(`${command}: ${line}`);
      if (record.outcome === 'held-off') {
        enqueue(() => printHoldOffReason(ports.fs, command, print));
      } else if (!UNRECORDED.has(record.outcome)) {
        enqueue(() => recordSettle(ports, command, line, record));
      }
    },
    flushed: () => chain,
  };
}
