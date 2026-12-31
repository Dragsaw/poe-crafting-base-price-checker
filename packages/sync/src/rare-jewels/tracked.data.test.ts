import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  parseEnvelope,
  RARE_JEWELS_TRACKED_SCHEMA_VERSION,
  rareJewelCanonicalKey,
  RareJewelTrackedFileSchema,
  WEIGHTS_SCHEMA_VERSION,
  WeightsFileSchema,
} from '@poe/contracts';
import type { EnvelopeResult } from '@poe/contracts';
import { rareJewelLegality } from '@poe/core';
import { describe, expect, it } from 'vitest';

/** The rules of the live list that stay true after a later curation (pnpm test:data). No exact count belongs here. */
const LIST = 'data/rare-jewels/tracked.json';
const WEIGHTS = 'data/weights.json';
const MIN_ACTIVE = 1800;
const MAX_ACTIVE = 3600;
const MAX_LINES = 20;

const pathOf = (file: string): string => fileURLToPath(new URL(`../../../../${file}`, import.meta.url));

const NO_DEPLOY = 'The page does not deploy until this is corrected.';

/** Shows the first lines and says how many it hides. */
function capped(lines: readonly string[]): string {
  const hidden = lines.length - MAX_LINES;
  return [...lines.slice(0, MAX_LINES), ...(hidden > 0 ? [`and ${String(hidden)} more`] : [])].join('\n');
}

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(pathOf(file), 'utf8'));
  } catch (error) {
    throw new Error(`cannot read ${file}: ${String(error)}\n${NO_DEPLOY}`, { cause: error });
  }
}

/** This test gates the page deploy, so each failure names its file. */
function load<T>(file: string, parse: (data: unknown) => EnvelopeResult<T>): T {
  const result = parse(readJson(file));
  if (result.ok) {
    return result.value;
  }
  const detail =
    result.reason === 'invalid'
      ? capped(result.issues.map(({ path, message }) => `${path.join('.')}: ${message}`))
      : `${result.reason} schemaVersion ${result.found}, expected ${result.expected}`;
  throw new Error(`${file} is refused:\n${detail}\n${NO_DEPLOY}`);
}

const readList = () => load(LIST, (data) => parseEnvelope(RareJewelTrackedFileSchema, data, RARE_JEWELS_TRACKED_SCHEMA_VERSION));

/** An absent Weights File judges nothing and is no violation (AD-47). */
const readWeights = () =>
  existsSync(pathOf(WEIGHTS)) ? load(WEIGHTS, (data) => parseEnvelope(WeightsFileSchema, data, WEIGHTS_SCHEMA_VERSION)) : undefined;

describe(`the live ${LIST}`, () => {
  it('matches the schema and holds each key once (INV-1, INV-3)', () => {
    const keys = readList().entries.map((entry) => rareJewelCanonicalKey(entry));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('holds no active triple that the live Weights File makes illegal (INV-2)', () => {
    const { violations } = rareJewelLegality(readList(), readWeights());
    const message = [
      `${LIST} has ${String(violations.length)} violation(s) against ${WEIGHTS}. ${NO_DEPLOY}`,
      'A change of either file can cause this. Run pnpm rare-jewels:check for the full list, then follow "A new Weights File" in AGENT-WORKFLOW.md.',
      capped(violations.map(({ entryKey, check, detail }) => `${entryKey} ${check}: ${detail}`)),
    ].join('\n');
    expect(violations.length, message).toBe(0);
  });

  it('holds a number of active triples inside the band of the workload', () => {
    const active = readList().entries.filter(({ status }) => status === 'active').length;
    const message = `${LIST} has ${String(active)} active entries, outside ${String(MIN_ACTIVE)} to ${String(MAX_ACTIVE)}. ${NO_DEPLOY}`;
    expect(active, message).toBeGreaterThanOrEqual(MIN_ACTIVE);
    expect(active, message).toBeLessThanOrEqual(MAX_ACTIVE);
  });
});
