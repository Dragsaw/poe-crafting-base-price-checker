import {
  flattenStatCatalogue,
  RARE_JEWELS_TRACKED_SCHEMA_VERSION,
  RareJewelTrackedFileSchema,
  StatCatalogueSchema,
  WEIGHTS_SCHEMA_VERSION,
  WeightsFileSchema,
} from '@poe/contracts';
import type { RareJewelArchetype, RareJewelTrackedFile, WeightsFile } from '@poe/contracts';

import { describeIssues, parseData, parseJson, readEnvelope, readJson, required } from '../json-files/json-files.ts';
import type { Result } from '../json-files/result.ts';
import { type Exceptions, ExceptionsSchema } from './decision.ts';

/** The files that both commands read. */

const TRACKED_FORMAT = { schema: RareJewelTrackedFileSchema, version: RARE_JEWELS_TRACKED_SCHEMA_VERSION };

export const readWeights = (path: string): Result<WeightsFile | undefined> =>
  readEnvelope(path, { schema: WeightsFileSchema, version: WEIGHTS_SCHEMA_VERSION });

export const readTrackedList = (path: string): Result<RareJewelTrackedFile | undefined> => readEnvelope(path, TRACKED_FORMAT);

/** The list in `text`, which `source` names in an error. `undefined` for an absent list. */
export function parseTrackedList(source: string, text: string | undefined): Result<RareJewelTrackedFile | undefined> {
  if (text === undefined) {
    return { ok: true, value: undefined };
  }
  const json = parseJson(source, text);
  return json.ok ? parseData(source, json.value.data, TRACKED_FORMAT) : json;
}

/** `pools.json` is a tracked file without entries, so the load refusals of AD-47 hold for it. */
export function readPools(path: string): Result<readonly RareJewelArchetype[]> {
  const read = required(path, readJson(path));
  if (!read.ok) {
    return read;
  }
  const { data } = read.value;
  const parsed = parseData(path, typeof data === 'object' && data !== null ? { ...data, entries: [] } : data, TRACKED_FORMAT);
  return parsed.ok ? { ok: true, value: parsed.value.archetypes } : parsed;
}

export function readExceptions(path: string): Result<Exceptions> {
  const read = required(path, readJson(path));
  if (!read.ok) {
    return read;
  }
  const parsed = ExceptionsSchema.safeParse(read.value.data);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: `${path} is refused: ${describeIssues(parsed.error.issues)}` };
}

/** The text of each stat id. A blank text counts as no text. */
export function readStatTexts(path: string): Result<ReadonlyMap<string, string>> {
  const read = required(path, readEnvelope(path, { schema: StatCatalogueSchema }));
  return read.ok
    ? { ok: true, value: new Map(flattenStatCatalogue(read.value).filter(({ text }) => text.trim() !== '').map(({ id, text }) => [id, text])) }
    : read;
}
