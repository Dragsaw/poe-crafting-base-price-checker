import { z } from 'zod';

import type { LocalData } from '../../domain/local-data.ts';
import type { LocalDataRefreshReport } from './local-data-holder.ts';

const REFRESH_TRIGGERS = ['start', 'tick', 'retry'] as const;

export type RefreshTrigger = (typeof REFRESH_TRIGGERS)[number];

const ArtifactStatusSchema = z.union([z.number(), z.literal('failed')]);

/** One line of `local-data.jsonl`: one Local Data check (E04-REQ-07). */
export const RefreshRecordSchema = z.object({
  /** Wall-clock instant the check ended, ISO-8601 UTC. */
  at: z.string(),
  trigger: z.enum(REFRESH_TRIGGERS),
  outcome: z.enum(['swapped', 'unchanged', 'kept']),
  /** The Local Data in use after the check, `null` for none. */
  version: z.string().nullable(),
  fetchedAt: z.string().nullable(),
  /** Per artifact path: the HTTP status, or `failed`. */
  artifacts: z.record(z.string(), ArtifactStatusSchema),
  /** Why a `kept` check kept the current set. */
  reason: z.string().optional(),
});

type RefreshRecord = z.infer<typeof RefreshRecordSchema>;

// eslint-disable-next-line unicorn/no-null -- boundary: the line keeps "no Local Data" as JSON `null`, which `undefined` would drop.
const JSON_NULL = null;

export function formatRefreshRecord(
  at: string,
  trigger: RefreshTrigger,
  report: LocalDataRefreshReport,
  current: Pick<LocalData<unknown>, 'version' | 'fetchedAt'> | undefined,
): string {
  const { fetched, artifacts } = report;
  const record: RefreshRecord = {
    at,
    trigger,
    outcome: fetched.kind,
    version: current?.version ?? JSON_NULL,
    fetchedAt: current?.fetchedAt ?? JSON_NULL,
    artifacts,
    ...(fetched.kind === 'kept' && { reason: fetched.reason }),
  };
  return JSON.stringify(record);
}
