import type { CopyKeyPort } from '../ports/copy-key.ts';
import type { ForegroundWindowPort } from '../ports/foreground-window.ts';
import type { TapLogStorePort } from '../ports/tap-log-store.ts';

export interface FakeCopyKeyOptions {
  /** Thrown by every send. */
  readonly failure?: Error;
  /** Runs inside each send, as the game's copy would. */
  readonly onSend?: () => void;
}

/** Counts copy keystrokes. */
export function fakeCopyKey({ failure, onSend }: FakeCopyKeyOptions = {}): CopyKeyPort & { readonly sends: () => number } {
  let sends = 0;
  return {
    send() {
      sends += 1;
      onSend?.();
      if (failure !== undefined) {
        throw failure;
      }
    },
    sends: () => sends,
  };
}

/** A foreground window owned by `image`; a thrown `Error` stands for a failed Win32 lookup. */
export function fakeForeground(image: string | undefined | Error): ForegroundWindowPort {
  return {
    imageName() {
      if (image instanceof Error) {
        throw image;
      }
      return image;
    },
  };
}

/** Keeps each appended line; rejects every append when `failure` is set. */
export function fakeTapLogStore(failure?: Error): TapLogStorePort & { readonly lines: string[] } {
  const lines: string[] = [];
  return {
    lines,
    append(line) {
      if (failure !== undefined) {
        return Promise.reject(failure);
      }
      lines.push(line);
      return Promise.resolve();
    },
  };
}
