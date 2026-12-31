import type { LeagueMismatchRecord, RunFailureRecord, SyncRunRecord } from '@poe/contracts';

import { LeagueMismatchError, LeagueRequestRejectedError } from '../../league/league-gate.ts';
import { MalformedRequestError } from '../../pricing/price-entry.ts';
import { CrossFileGateError, crossFileGateRecords } from '../cross-file-gate.ts';

/** The records a throw leaves: one per failing cross-file check, else one (AD-19). */
export function failureRecords(error: unknown, currentKey: string | undefined): SyncRunRecord[] {
  return error instanceof CrossFileGateError ? crossFileGateRecords(error) : [failureRecord(error, currentKey)];
}

function failureRecord(error: unknown, currentKey: string | undefined): LeagueMismatchRecord | RunFailureRecord {
  if (error instanceof LeagueMismatchError) {
    return {
      kind: 'league-mismatch',
      configuredLeague: error.configuredLeague,
      availableLeagues: [...error.availableLeagues],
    };
  }
  const message = (error instanceof Error ? error.message : String(error)) || 'unknown error';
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
