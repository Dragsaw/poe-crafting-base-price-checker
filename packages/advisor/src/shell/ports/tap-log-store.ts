/** Appends one line to AD-42's tap log inside `userData`. */
export interface TapLogStorePort {
  append(line: string): Promise<void>;
}
