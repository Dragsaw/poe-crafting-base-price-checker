import { describe, expect, it } from 'vitest';

import { validBodies } from '../test-support/local-data-fixtures.ts';
import { ARTIFACT_KEYS, LOCAL_DATA_ARTIFACTS, validateArtifacts } from './artifacts.ts';

interface AllowlistEntry {
  readonly path: string;
  readonly required: boolean;
}

// `tools/prune-pages.mjs` is outside the project: a static import would pull it into the program.
const SCRIPT = `${import.meta.dirname}/../../../../../tools/prune-pages.mjs`;

const { ALLOWLIST: allowlist } = (await import(/* @vite-ignore */ SCRIPT)) as { ALLOWLIST: readonly AllowlistEntry[] };

describe("AD-36's six artifacts", () => {
  it('are six of the paths the Pages build keeps, never sync-report.json (AD-24)', () => {
    const paths = ARTIFACT_KEYS.map((key) => LOCAL_DATA_ARTIFACTS[key].path);
    expect(paths).toHaveLength(6);
    expect(new Set(paths).size).toBe(6);
    expect(allowlist.map((entry) => entry.path)).toEqual(expect.arrayContaining(paths));
    expect(paths).not.toContain('sync-report.json');
  });

  it('are all required but weights.json', () => {
    expect(ARTIFACT_KEYS.filter((key) => !LOCAL_DATA_ARTIFACTS[key].required)).toEqual(['weights']);
  });
});

describe('validateArtifacts (E02-REQ-16)', () => {
  it('accepts six valid bodies and keeps each as received', () => {
    const bodies = validBodies();
    const validation = validateArtifacts(bodies);
    expect(validation.ok && validation.valid).toEqual(bodies);
    expect(validation.ok && validation.set.weights).toBeDefined();
  });

  it.each(ARTIFACT_KEYS.filter((key) => key !== 'weights'))('refuses the set when the required %s is absent', (key) => {
    expect(validateArtifacts({ ...validBodies(), [key]: undefined })).toEqual({ ok: false, path: LOCAL_DATA_ARTIFACTS[key].path, reason: 'absent' });
  });

  it('refuses an unknown major', () => {
    const bodies = { ...validBodies(), config: { schemaVersion: '2.0.0', league: 'Forbidden Rites', minChunkSearches: 1 } };
    expect(validateArtifacts(bodies)).toEqual({ ok: false, path: 'config.json', reason: 'unknown-major' });
  });

  it('refuses an invalid required body', () => {
    expect(validateArtifacts({ ...validBodies(), dataset: { schemaVersion: '1.0.0' } })).toMatchObject({ ok: false, path: 'dataset.json', reason: 'invalid' });
  });

  it.each([
    ['absent', undefined],
    ['invalid', { schemaVersion: '7.0.0' }],
    ['an old major', { schemaVersion: '6.0.0' }],
  ])('accepts the set without a Weights File that is %s', (_label, weights) => {
    const validation = validateArtifacts({ ...validBodies(), weights });
    expect(validation.ok).toBe(true);
    expect(validation.ok && validation.set.weights).toBeUndefined();
    expect(validation.ok && 'weights' in validation.valid).toBe(false);
  });
});
