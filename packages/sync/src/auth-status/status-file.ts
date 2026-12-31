// Outside `data/`, because the tick commits `data/`; git-ignored, so the tick's drift guard skips it.

import type { ClockPort, FilesystemPort } from '@poe/contracts';

import type { SettleListener, SettleRecord } from '../trade/auth-settle.ts';
import { parseSearchLimits } from './search-limits.ts';
import type { SearchLimits } from './search-limits.ts';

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
  readonly searchLimits?: SearchLimits;
}

/** Absent, not JSON or another shape is an empty record; a failed read throws. */
async function readStatus(fs: FilesystemPort): Promise<Readonly<Record<string, unknown>>> {
  const text = (await fs.readTextFile(AUTH_STATUS_PATH)) ?? '';
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function writeStatus(fs: FilesystemPort, status: object): Promise<void> {
  return fs.writeTextFile(AUTH_STATUS_PATH, `${JSON.stringify(status, undefined, 2)}\n`);
}

/** `undefined` when absent or unreadable. */
export async function readRecordedLimits(fs: FilesystemPort): Promise<SearchLimits | undefined> {
  try {
    const { searchLimits } = await readStatus(fs);
    return parseSearchLimits(searchLimits);
  } catch {
    return undefined;
  }
}

/** Never rejects: a failed write must not change the run's outcome or exit code. */
export async function recordSettle(
  { fs, clock }: StatusPorts,
  command: string,
  line: string,
  record: SettleRecord,
): Promise<void> {
  try {
    const at = clock.now();
    const searchLimits = await readRecordedLimits(fs);
    const status: AuthStatusFile = {
      at,
      command,
      line,
      outcome: record.outcome,
      ...(record.evidence !== undefined && { evidence: record.evidence }),
      ...(searchLimits !== undefined && { searchLimits }),
    };
    await writeStatus(fs, status);
  } catch {
    // The console line already carries the outcome.
  }
}

/** The recorded line and time only; `undefined` when absent or unreadable. */
export async function readRecordedOutcome(
  fs: FilesystemPort,
): Promise<{ readonly at: string; readonly command: string; readonly line: string } | undefined> {
  try {
    const { at, command, line } = await readStatus(fs);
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
  /** Call when a chunk ends, with redacted limits; limits of an answer already stored are skipped. */
  readonly recordLimits: (limits: SearchLimits | undefined) => void;
  readonly flushed: () => Promise<void>;
}

/** One chain, so the reason line of a hold-off and each write keep their order. */
export function createSettleRecorder(
  ports: StatusPorts,
  command: string,
  print: (line: string) => void,
): SettleRecorder {
  let chain = Promise.resolve();
  let storedLimitsAt: string | undefined;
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
    recordLimits: (limits) => {
      if (limits === undefined) {
        return;
      }
      enqueue(async () => {
        if (limits.at === storedLimitsAt) {
          return;
        }
        // A read that throws skips the write, which would drop the recorded outcome.
        await writeStatus(ports.fs, { ...(await readStatus(ports.fs)), searchLimits: limits });
        storedLimitsAt = limits.at;
      });
    },
    flushed: () => chain,
  };
}
