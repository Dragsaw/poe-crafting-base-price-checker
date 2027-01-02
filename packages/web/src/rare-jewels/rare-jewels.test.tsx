import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FETCH_FAILURE_TITLE, REFUSAL_TITLE, TRY_AGAIN } from '../frame/FailureScreen';
import { NOT_SYNCED_YET } from '../frame/trust-copy';
import { click, closePage, find, isSwitchAboveFrame, openPage } from '../mode/test-support';
import { PageRouter } from '../mode/PageRouter';
import { gate, sharedServer, TEST_LEAGUE, type ArtifactAnswer } from '../test-support/artifact-server';
import { flush, mount, settleTo } from '../test-support/dom';
import { rareDatasetPricedAt, serveBothModes } from '../test-support/rare-jewels-server';
import { report } from '../test-support/sync-report-fixtures';
import { PageProvider } from '../theme/PageProvider';
import { NO_PRICES_PUBLISHED, RareJewels } from './RareJewels';

const server = await sharedServer();
const NO_PRICE_YET = `No triple has a price from ${TEST_LEAGUE} yet.`;
const ABSENT: ArtifactAnswer = { kind: 'status', status: 404 };
const experience = Object.values(
  import.meta.glob<string>('../../../../docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
)[0];

afterEach(closePage);

type Answers = Parameters<typeof serveBothModes>[1];

function open(answers: Answers = {}): () => string[] {
  const requested = serveBothModes(server, answers);
  openPage('/?mode=rare-jewels', <PageRouter />);
  return requested;
}

/** The league and the age text of the header, and the statement under it. */
function header(): readonly (string | undefined)[] {
  return ['[data-header-bar] [data-league]', '[data-header-bar] [data-slot="sync"]', '[data-list-statement]'].map((selector) => find(selector)?.textContent);
}

const minutesAgo = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString();
const ABORTED: ArtifactAnswer = { kind: 'json', body: report({ runStartedAt: minutesAgo(5) }) };
const FINISHED: ArtifactAnswer = { kind: 'json', body: report({ runStartedAt: minutesAgo(5), runFinishedAt: minutesAgo(4) }) };
const PRICED: ArtifactAnswer = { kind: 'json', body: rareDatasetPricedAt(minutesAgo(40)) };

describe('the ready mode', () => {
  it('shows the league and the sync age, the three views, the filters and state 53', async () => {
    open({ rare: { 'rare-jewels/sync-report.json': FINISHED, 'rare-jewels/dataset.json': PRICED } });
    await settleTo('ready');
    expect(header()).toEqual([TEST_LEAGUE, 'Synced 40m ago', NO_PRICE_YET]);
    expect(find('[data-view-options]')?.textContent).toBe('LeaderboardCraftJackpots');
    expect(find('[data-controls-row]')?.textContent).toContain('AllRubyEmeraldSapphire');
    expect(find('[data-footer-legend]')).toBeDefined();
    expect(isSwitchAboveFrame()).toBe(true);
  });

  it('keeps the age of the prices when the last run stopped early', async () => {
    open({ rare: { 'rare-jewels/sync-report.json': ABORTED, 'rare-jewels/dataset.json': PRICED } });
    await settleTo('ready');
    expect(header()[1]).toBe('Synced 40m ago');
  });

  it('reads Not synced yet beside a report without a price', async () => {
    open({ rare: { 'rare-jewels/sync-report.json': FINISHED } });
    await settleTo('ready');
    expect(header()[1]).toBe(NOT_SYNCED_YET);
  });

  it('opens with no sync report, and does not need the weights file', async () => {
    open({ rare: { 'rare-jewels/sync-report.json': ABSENT, 'rare-jewels/dataset.json': PRICED }, root: { weights: { kind: 'status', status: 500 } } });
    await settleTo('ready');
    expect(header()).toEqual([TEST_LEAGUE, NOT_SYNCED_YET, NO_PRICE_YET]);
  });
});

describe('a pending file', () => {
  it('keeps the bare frame until the last file arrives', async () => {
    const held = gate();
    const requested = open({ rare: { 'rare-jewels/dataset.json': { kind: 'gated', gate: held.promise } } });
    await vi.waitFor(async () => {
      await flush();
      expect(requested()).toHaveLength(5);
    });
    // The four other answers arrive in these turns.
    await flush();
    await flush();
    expect(find('[data-frame]')?.dataset['state']).toBe('pending');
    expect(find('[data-frame] :is(button, input, [role="tab"], [data-footer-legend])')).toBeUndefined();
    expect(find('[data-frame]')?.textContent.trim()).toBe('');
    held.open();
    await settleTo('ready');
  });

  it('drops the aborted load of a StrictMode mount: no state 56 while the live load waits', async () => {
    const held = gate();
    const requested = serveBothModes(server, { rare: { 'rare-jewels/dataset.json': { kind: 'gated', gate: held.promise } } });
    // `StrictMode` outermost, as in `main.tsx`: React runs effects twice only then.
    mount(
      <StrictMode>
        <PageProvider>
          <RareJewels />
        </PageProvider>
      </StrictMode>,
    );
    await vi.waitFor(async () => {
      await flush();
      expect(requested().length).toBeGreaterThanOrEqual(5);
    });
    await flush();
    expect(find('[data-frame]')?.dataset['state']).toBe('pending');
    held.open();
    await settleTo('ready');
  });
});

describe('state 52', () => {
  it.each([
    ['the list', { 'rare-jewels/tracked.json': ABSENT }],
    ['the dataset', { 'rare-jewels/dataset.json': ABSENT }],
    ['both', { 'rare-jewels/tracked.json': ABSENT, 'rare-jewels/dataset.json': ABSENT }],
  ] as const)('shows under the header without %s, and is no failure screen', async (_absent, rare) => {
    open({ rare: { ...rare, 'rare-jewels/sync-report.json': ABSENT } });
    await settleTo('ready');
    expect(header()).toEqual([TEST_LEAGUE, NOT_SYNCED_YET, NO_PRICES_PUBLISHED]);
    expect(find('[data-failure]')).toBeUndefined();
    expect(experience).toContain(`\`${NO_PRICES_PUBLISHED}\``);
  });
});

describe('state 56', () => {
  const wrongVersion: ArtifactAnswer = { kind: 'json', body: { schemaVersion: '99.0.0' } };
  const wrongShape: ArtifactAnswer = { kind: 'json', body: { schemaVersion: '1.0.0', entries: 'none' } };
  it.each<[string, Answers, 'failed' | 'refused', string]>([
    ['a dataset that did not arrive', { rare: { 'rare-jewels/dataset.json': { kind: 'status', status: 500 } } }, 'failed', 'rare-jewels/dataset.json'],
    ['a dataset of another version', { rare: { 'rare-jewels/dataset.json': wrongVersion } }, 'refused', 'rare-jewels/dataset.json'],
    ['a list with a wrong shape', { rare: { 'rare-jewels/tracked.json': wrongShape } }, 'refused', 'rare-jewels/tracked.json'],
    ['an absent config', { root: { config: ABSENT } }, 'refused', 'config.json'],
    ['a refused list beside an absent dataset', { rare: { 'rare-jewels/tracked.json': wrongShape, 'rare-jewels/dataset.json': ABSENT } }, 'refused', 'rare-jewels/tracked.json'],
  ])('names %s, and its retry opens the mode after a good answer', async (_fault, answers, state, path) => {
    open(answers);
    await settleTo(state);
    expect(isSwitchAboveFrame()).toBe(true);
    expect(find('[data-failure] h1')?.textContent).toBe(state === 'failed' ? FETCH_FAILURE_TITLE : REFUSAL_TITLE);
    expect(find('[data-part="artifact"]')?.textContent).toBe(path);
    expect(find('[data-show-more="retry"]')?.textContent).toBe(TRY_AGAIN);
    serveBothModes(server);
    click('[data-show-more="retry"]');
    expect(find('[data-frame]')?.dataset['state']).toBe('pending');
    await settleTo('ready');
    expect(find('[data-failure]')).toBeUndefined();
    expect(find('[data-league]')?.textContent).toBe(TEST_LEAGUE);
  });
});
