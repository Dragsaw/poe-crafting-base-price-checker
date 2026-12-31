import type { ClockPort, FakeFiles, FakeFilesystemPort } from '@poe/contracts';

/** What a failed write leaves behind: the real adapter truncates the file first. */
export type Remains = 'old' | 'empty' | 'cut';
export const REMAINS: readonly Remains[] = ['old', 'empty', 'cut'];

export interface DiskFault {
  /** `write` counts from 1. The lock is not counted: it is no `writeTextFile`. */
  readonly isFailing: (write: number, path: string) => boolean;
  readonly leaves?: Remains;
}

export const NO_FAULT: DiskFault = { isFailing: () => false };

export async function filesOf(fs: FakeFilesystemPort): Promise<FakeFiles> {
  const files = await Promise.all(
    fs.paths().map(async (path) => {
      const modifiedAt = await fs.lastModifiedAt(path);
      const contents = (await fs.readTextFile(path)) ?? '';
      return [path, { contents, ...(modifiedAt !== undefined && { modifiedAt }) }] as const;
    }),
  );
  return Object.fromEntries(files);
}

/** Fails the chosen writes, stamps file times, and keeps the files as each change left them. */
export function faultyDisk(fs: FakeFilesystemPort, clock: ClockPort, fault: DiskFault) {
  const tried: string[] = [];
  const failed: string[] = [];
  const states: FakeFiles[] = [];
  const disk: FakeFilesystemPort = {
    ...fs,
    async writeTextFile(path, contents) {
      tried.push(path);
      const isFailing = fault.isFailing(tried.length, path);
      const { leaves = 'old' } = fault;
      if (!isFailing || leaves !== 'old') {
        const cut = leaves === 'cut' ? contents.slice(0, contents.length / 2) : '';
        fs.setFile(path, { contents: isFailing ? cut : contents, modifiedAt: clock.now() });
      }
      states.push(await filesOf(fs));
      if (!isFailing) {
        return;
      }
      failed.push(path);
      throw new Error(`disk full: ${path}`);
    },
    async replaceTextFile(path, contents) {
      tried.push(path);
      const isFailing = fault.isFailing(tried.length, path);
      const { leaves = 'old' } = fault;
      const temporary = `${path}.tmp`;
      // The old file stays: only the temporary one can be a part.
      if (!isFailing || leaves !== 'old') {
        const cut = leaves === 'cut' ? contents.slice(0, contents.length / 2) : '';
        fs.setFile(temporary, { contents: isFailing ? cut : contents, modifiedAt: clock.now() });
      }
      states.push(await filesOf(fs));
      if (isFailing) {
        failed.push(path);
        throw new Error(`disk full: ${path}`);
      }
      await fs.deleteFile(temporary);
      fs.setFile(path, { contents, modifiedAt: clock.now() });
      states.push(await filesOf(fs));
    },
    async deleteFile(path) {
      await fs.deleteFile(path);
      states.push(await filesOf(fs));
    },
  };
  return { fs: disk, tried, failed, states };
}
