import { expect } from 'vitest';

const REGEX_SPECIALS = /[$()*+.?[\\\]^{|}]/g;

/** The session-auth outcome line `text`, followed by its evidence suffix. */
export function withEvidence(text: string): unknown {
  const escaped = text.replaceAll(REGEX_SPECIALS, (special) => `\\${special}`);
  return expect.stringMatching(new RegExp(String.raw`^${escaped}: \S`));
}
