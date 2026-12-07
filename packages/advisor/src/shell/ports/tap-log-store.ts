/** Appends one line to a JSON-lines log inside `userData`: AD-42's tap log or the refresh log. */
export interface TapLogStorePort {
  append(line: string): Promise<void>;
}
