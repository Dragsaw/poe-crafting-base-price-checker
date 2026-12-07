/** Read-only access to the AD-37 filter file (INV-5): no write path exists. */
export interface SettingsFilePort {
  /** The modification time in milliseconds, or `undefined` when the file does not exist. */
  modifiedAt(path: string): Promise<number | undefined>;
  /** The first line, without its line break, or `undefined` when the file does not exist. */
  readFirstLine(path: string): Promise<string | undefined>;
}
