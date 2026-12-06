import { readFile } from 'node:fs/promises';
import nodePath from 'node:path';

import { z } from 'zod';

import { ADVISOR_SETTINGS_FILE } from '../app-identity.ts';

/** The Pick-up Filter's fixed name, as `web` saves it (AD-37). */
const FILTER_FILE_NAME = 'crafting-bases.filter';

const AdvisorSettingsSchema = z.object({ filterPath: z.string().min(1) });

/** AD-37's file under the Documents known folder (GM-47), or A-3's override from `userData`. */
export async function resolveFilterPath(documents: string, userData: string): Promise<string> {
  const standard = nodePath.join(documents, 'My Games', 'Path of Exile 2', FILTER_FILE_NAME);
  try {
    const text = await readFile(nodePath.join(userData, ADVISOR_SETTINGS_FILE), 'utf8');
    const settings = AdvisorSettingsSchema.safeParse(JSON.parse(text));
    return settings.success ? settings.data.filterPath : standard;
  } catch {
    return standard;
  }
}
