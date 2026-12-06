/** AD-36's persisted Local Data inside `userData`. */
export interface LocalDataStorePort {
  /** The saved text, or `undefined` when nothing was saved yet. */
  load(): Promise<string | undefined>;
  save(text: string): Promise<void>;
}
