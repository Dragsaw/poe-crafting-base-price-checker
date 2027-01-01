/** The search rules of the stash box: each line alone, and no case (GM-77, GM-78, GM-81, GM-82). */

export type LineTest = (line: string) => boolean;

/** One choice of a group. A piece holds no other special sign than `^\d.+` and `$` (AD-53). */
export function pieceTest(piece: string): LineTest {
  const pattern = new RegExp(piece, 'i');
  return (line) => pattern.test(line);
}

/** The groups of a finished text, each as a test of one line. */
export function groupTests(text: string): readonly LineTest[] {
  const groups = text.match(/"[^"]*"|[^\s"]+/g) ?? [];
  return groups.map((group) => {
    const tests = group.replaceAll('"', '').split('|').map((piece) => pieceTest(piece));
    return (line) => tests.some((isMatch) => isMatch(line));
  });
}

/** Whether the stash box marks an item with this text. */
export function isMarkedBy(tests: readonly LineTest[], itemText: string): boolean {
  const lines = itemText.split('\n');
  return tests.every((isMatch) => lines.some((line) => isMatch(line)));
}
