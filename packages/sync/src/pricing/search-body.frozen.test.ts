import { readFileSync } from 'node:fs';

import { canonicalKey, CatalogueItemsFileSchema, TrackedFileSchema } from '@poe/contracts';
import { expect, it } from 'vitest';

import { buildSearchBody, itemTypesOf } from './search-body.ts';

// Pins AD-16 byte identity; regenerate the snapshot only when a search body is meant to change.
const ROOT = new URL('../../../../', import.meta.url);
const SNAPSHOT = new URL('search-body.frozen.snapshot.json', import.meta.url);

function readFrozen(path: string): unknown {
  return JSON.parse(readFileSync(new URL(`test/fixtures/frozen-data/${path}`, ROOT), 'utf8'));
}

function bodyText(build: () => unknown): string {
  try {
    return JSON.stringify(build());
  } catch (error) {
    const { name, message } = error as Error;
    return `throws ${name}: ${message}`;
  }
}

it('builds a byte-identical search body for every frozen tracked entry (AD-16, AD-39)', () => {
  const tracked = TrackedFileSchema.parse(readFrozen('tracked.json')).entries;
  const itemTypes = itemTypesOf(CatalogueItemsFileSchema.parse(readFrozen('catalogue/items.json')));
  const expected = JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as Record<string, string>;

  const actual = Object.fromEntries(tracked.map((entry) => [canonicalKey(entry), bodyText(() => buildSearchBody(entry, itemTypes))]));

  expect(tracked).toHaveLength(205);
  expect(Object.keys(actual)).toEqual(Object.keys(expected));
  for (const [key, text] of Object.entries(expected)) {
    expect(actual[key], key).toBe(text);
  }
});
