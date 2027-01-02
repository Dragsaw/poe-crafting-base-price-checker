// The published files of both modes. Loopback URLs pass the MSW guard unhandled, so an assertion
// that a mode does not fetch a file needs the recording handler of that file.

import { rareJewelCanonicalKey, type DatasetFile, type RareJewelTrackedFile } from '@poe/contracts';
import type { SetupServer } from 'msw/node';

import type { ArtifactKey } from '../load/artifacts';
import { recordingHandler, serveArtifacts, TEST_LEAGUE, VALID_BODIES, type ArtifactAnswer } from './artifact-server';

const PREFIXES = ['explicit.stat_2843214518', 'explicit.stat_1002362373'] as const;
const SUFFIX = 'explicit.stat_2709367754';

const TRACKED: RareJewelTrackedFile = {
  schemaVersion: '1.0.0',
  archetypes: [
    { id: 'ruby-sword', name: 'Sword', jewelType: 'Ruby', summary: '', prefixStatIds: [...PREFIXES], suffixStatIds: [SUFFIX] },
  ],
  entries: [
    {
      kind: 'rare-jewel-3mod',
      jewelType: 'Ruby',
      split: '2P+1S',
      statIds: [PREFIXES[1], SUFFIX, PREFIXES[0]],
      archetypeTags: ['ruby-sword'],
      status: 'active',
    },
  ],
};

const DATASET: DatasetFile = {
  schemaVersion: '1.0.0',
  league: TEST_LEAGUE,
  generatedAt: '2026-09-26T14:34:21.684Z',
  entries: TRACKED.entries.map((entry) => ({
    entryKey: rareJewelCanonicalKey(entry),
    price: { state: 'not-yet-synced', reason: 'never-synced' },
  })),
  currencyRates: [],
};

/** The dataset with its one triple priced at `observedAt`, in an earlier league so that no row shows. */
export function rareDatasetPricedAt(observedAt: string): DatasetFile {
  const exchangeObservation = { currencyId: 'divine', rate: 1, source: 'measured', league: 'Standard', asOf: observedAt } as const;
  return {
    ...DATASET,
    entries: DATASET.entries.map((entry) => ({
      ...entry,
      price: { state: 'priced', observation: { league: 'Standard', observedAt, priceDivine: 1, sampleSize: 10, exchangeObservation } },
    })),
  };
}

const RARE_BODIES = {
  'rare-jewels/tracked.json': TRACKED,
  'rare-jewels/dataset.json': DATASET,
  'rare-jewels/sync-report.json': VALID_BODIES.syncReport,
  // Never published: a trap, as `NEVER_FETCHED_PATH` is.
  'rare-jewels/sync-progress.json': {},
} as const;

type RarePath = keyof typeof RARE_BODIES;

/** Serves both modes. The returned function lists the requested paths so far, sorted, relative to the site. */
export function serveBothModes(
  server: SetupServer,
  { root = {}, rare = {} }: {
    readonly root?: Partial<Record<ArtifactKey, ArtifactAnswer>>;
    readonly rare?: Partial<Record<RarePath, ArtifactAnswer>>;
  } = {},
): () => string[] {
  const requests = serveArtifacts(server, root);
  server.use(
    ...(Object.keys(RARE_BODIES) as RarePath[]).map((path) => recordingHandler(path, RARE_BODIES[path], rare[path], requests)),
  );
  return () => requests.map(({ url }) => url.pathname.slice(1)).toSorted((a, b) => a.localeCompare(b));
}
