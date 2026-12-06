/** Read-only clipboard access (AD-34). No port method writes the clipboard. */
export interface ClipboardPort {
  sequenceNumber(): number;
  readText(): Promise<string>;
}
