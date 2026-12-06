import type { SettingsFilePort } from '../ports/settings-file.ts';

interface FakeFile {
  modifiedAt: number;
  text: string;
}

/** An in-memory filter folder; counts first-line reads. A queued `Error` fails the next read. */
export class FakeSettingsFile implements SettingsFilePort {
  readonly files = new Map<string, FakeFile>();
  readonly readFailures: Error[] = [];
  firstLineReads = 0;

  write(path: string, text: string, modifiedAt: number): void {
    this.files.set(path, { text, modifiedAt });
  }

  modifiedAt(path: string): Promise<number | undefined> {
    return Promise.resolve(this.files.get(path)?.modifiedAt);
  }

  readFirstLine(path: string): Promise<string | undefined> {
    this.firstLineReads += 1;
    const failure = this.readFailures.shift();
    return failure === undefined ? Promise.resolve(this.files.get(path)?.text.split('\n', 1)[0]) : Promise.reject(failure);
  }
}
