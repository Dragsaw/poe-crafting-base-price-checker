import type { LeagueMismatchRecord, RunFailureRecord, SyncRunRecord } from '@poe/contracts';

import { LeagueMismatchError, LeagueRequestRejectedError } from '../../league/league-gate.ts';
import { MalformedRequestError } from '../../pricing/price-entry.ts';
import { CrossFileGateError, crossFileGateRecords } from '../cross-file-gate.ts';

type Redact = (text: string) => string;

/** The records a throw leaves: one per failing cross-file check, else one (AD-19). */
export function failureRecords(error: unknown, currentKey: string | undefined, redact: Redact): SyncRunRecord[] {
  return error instanceof CrossFileGateError ? crossFileGateRecords(error) : [failureRecord(error, currentKey, redact)];
}

function failureRecord(
  error: unknown,
  currentKey: string | undefined,
  redact: Redact,
): LeagueMismatchRecord | RunFailureRecord {
  if (error instanceof LeagueMismatchError) {
    return {
      kind: 'league-mismatch',
      configuredLeague: error.configuredLeague,
      availableLeagues: error.availableLeagues.map((name) => redact(name)),
    };
  }
  const message = redact((error instanceof Error ? error.message : String(error)) || 'unknown error');
  if (error instanceof LeagueRequestRejectedError) {
    return { kind: 'run-failure', reason: 'trade-request-rejected', status: error.status, message };
  }
  if (error instanceof MalformedRequestError) {
    return {
      kind: 'run-failure',
      reason: 'trade-request-rejected',
      entryKey: error.entryKey,
      status: error.status,
      message,
    };
  }
  return {
    kind: 'run-failure',
    reason: 'unrecoverable-error',
    ...(currentKey !== undefined && { entryKey: currentKey }),
    message,
  };
}
