import { fileURLToPath } from 'node:url';

import { readRepositorySnapshot } from '../dry-run.ts';
import type { DryRunSnapshot } from '../dry-run.ts';
import type { SyncProfileName } from '../rare-jewels/profile-selection.ts';
import { RECORDED_LEAGUE } from '../test-support/recorded-league.ts';

const FROZEN_DATA_DIR = fileURLToPath(new URL('../../../../test/fixtures/frozen-data', import.meta.url));

/** The frozen snapshot, moved by default to the league `fixtures/` was recorded in, so the league gate and the rates apply. */
export async function frozenSnapshot(
  profile: SyncProfileName = 'crafting-bases',
  league = RECORDED_LEAGUE,
): Promise<DryRunSnapshot> {
  const snapshot = await readRepositorySnapshot(FROZEN_DATA_DIR, profile);
  const config = JSON.parse(snapshot.config ?? '{}') as Record<string, unknown>;
  const currencies = JSON.parse(snapshot.currencies ?? '{"rates":[]}') as { rates: Record<string, unknown>[] };
  return {
    ...snapshot,
    config: JSON.stringify({ ...config, league }),
    currencies: JSON.stringify({ ...currencies, rates: currencies.rates.map((rate) => ({ ...rate, league })) }),
  };
}
