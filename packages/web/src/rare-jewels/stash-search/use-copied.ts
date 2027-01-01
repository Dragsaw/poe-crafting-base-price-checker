import { useCallback, useEffect, useRef, useState } from 'react';

import { COPIED_MS } from '../../shared/copied';

interface CopyResult {
  readonly key: string;
  readonly text: string;
  readonly attempt: number;
  readonly isCopied: boolean;
  /** False once the button reads its own name again, or the field of a refused copy is gone. */
  readonly isShown: boolean;
}

interface FailedCopy {
  readonly text: string;
  /** Different for each refused copy. */
  readonly attempt: number;
}

interface Copying {
  readonly copy: (key: string, text: string) => Promise<void>;
  /** The key of the last copy, while the page still offers exactly that text. */
  readonly lastKey: string | undefined;
  readonly copiedKey: string | undefined;
  readonly failed: FailedCopy | undefined;
}

const hidden = (result: CopyResult | undefined): CopyResult | undefined => result && { ...result, isShown: false };

/** Only the last click counts. `textOf` gives the text that a key offers now, if it offers one. */
export function useCopied(textOf: (key: string) => string | undefined): Copying {
  const [result, setResult] = useState<CopyResult>();
  const attempts = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const copy = useCallback(async (key: string, text: string): Promise<void> => {
    attempts.current += 1;
    const attempt = attempts.current;
    let isCopied = true;
    try {
      // Without a clipboard, as on a page without HTTPS, this line throws too.
      await navigator.clipboard.writeText(text);
    } catch {
      isCopied = false;
    }
    if (attempt !== attempts.current) {
      return;
    }
    clearTimeout(timer.current);
    setResult({ key, text, attempt, isCopied, isShown: true });
    if (isCopied) {
      timer.current = setTimeout(() => {
        setResult(hidden);
      }, COPIED_MS);
    }
  }, []);
  useEffect(
    () => () => {
      attempts.current += 1;
      clearTimeout(timer.current);
    },
    [],
  );

  const isOffered = result !== undefined && textOf(result.key) === result.text;
  // Forgets it, so that an offer that returns does not bring the field back and take the focus.
  useEffect(() => {
    if (!isOffered && result?.isShown === true) {
      setResult(hidden);
    }
  }, [isOffered, result]);

  const shown = isOffered && result.isShown ? result : undefined;
  return {
    copy,
    lastKey: isOffered ? result.key : undefined,
    copiedKey: shown?.isCopied === true ? shown.key : undefined,
    failed: shown?.isCopied === false ? shown : undefined,
  };
}
