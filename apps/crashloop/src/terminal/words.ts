/** Words on a screen and in a line, for fingers. No DOM. */

/** Undoes what a phone's keyboard does: `--` must stay `--`. */
export const normalise = (text: string): string =>
  text
    .replaceAll(/[—–]/g, "--")
    .replaceAll(/[‘’‚‛]/g, "'")
    .replaceAll(/[“”„‟]/g, '"')
    .replaceAll("…", "...")
    .replaceAll("\u00a0", " ");

/** The word at a place of a row, without what ends a sentence. */
export function wordAt(line: string, index: number): { start: number; word: string } | null {
  for (const found of line.matchAll(/[^\s"'`,;()[\]{}<>|]+/g)) {
    const word = found[0].replace(/[:.]+$/, "");
    if (index >= found.index && index < found.index + word.length)
      return { start: found.index, word };
  }
  return null;
}

export function insertWord(
  text: string,
  cursor: number,
  word: string,
): { text: string; cursor: number } {
  const before = text.slice(0, cursor);
  const after = text.slice(cursor).replace(/^ /, "");
  const head = `${before}${before && !/[ =/]$/.test(before) ? " " : ""}${word} `;
  return { text: head + after, cursor: head.length };
}

/** How `now` came from `old` by one change. */
export function diff(old: string, now: string): { removed: number; added: string } {
  let start = 0;
  while (start < old.length && old[start] === now[start]) start++;
  let end = 0;
  while (end < Math.min(old.length, now.length) - start && old.at(-1 - end) === now.at(-1 - end))
    end++;
  return { removed: old.length - start - end, added: now.slice(start, now.length - end) };
}
