import { type SettingsLineState, settingsLineStateOf } from '../../domain/settings-line-state.ts';
import type { SettingsFilePort } from '../ports/settings-file.ts';

export interface SettingsLineReader {
  /** The state of the last save (UJ-9). Never rejects. */
  read(): Promise<SettingsLineState>;
}

interface Cached {
  readonly modifiedAt: number;
  readonly state: SettingsLineState;
}

/** AD-37's freshness check: a `stat` per tap, and the first line again only when the time changed. */
export function createSettingsLineReader(file: SettingsFilePort, path: string): SettingsLineReader {
  let cached: Cached | undefined;

  async function readFresh(): Promise<SettingsLineState> {
    const modifiedAt = await file.modifiedAt(path);
    if (modifiedAt === undefined) {
      cached = undefined;
      return { kind: 'absent' };
    }
    if (cached?.modifiedAt === modifiedAt) {
      return cached.state;
    }
    const state = settingsLineStateOf(await file.readFirstLine(path));
    cached = { modifiedAt, state };
    return state;
  }

  return {
    async read() {
      try {
        return await readFresh();
      } catch {
        cached = undefined;
        return { kind: 'unreadable' };
      }
    },
  };
}
