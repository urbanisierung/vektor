/** The editor's changes of whole lines and of the cursor: text and selection in, the same out. */

export interface Edit {
  text: string;
  start: number;
  end: number;
}

const cursor = (text: string, at: number): Edit => ({ text, start: at, end: at });

/** The lines and, of them, the first and the last that the selection touches. */
function span({ text, start, end }: Edit): { rows: string[]; from: number; to: number } {
  const row = (at: number): number => text.slice(0, at).split("\n").length - 1;
  // A selection that ends where a line begins does not take it.
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  return { rows: text.split("\n"), from: row(start), to: row(last) };
}

/** Where a row begins. */
const startOf = (rows: readonly string[], row: number): number =>
  rows.slice(0, row).reduce((n, r) => n + r.length + 1, 0);

/** Changes the start of every selected line; the selection stays on its text. */
function shift(edit: Edit, change: (row: string) => string): Edit {
  const { rows, from, to } = span(edit);
  let { start, end } = edit;
  let at = startOf(rows, from);
  for (let i = from; i <= to; i++) {
    const row = change(rows[i]!);
    const more = row.length - rows[i]!.length;
    const move = (p: number): number => (p < at ? p : Math.max(at, p + more));
    [start, end] = [move(start), move(end)];
    rows[i] = row;
    at += row.length + 1;
  }
  return { text: rows.join("\n"), start, end };
}

export const indent = (edit: Edit): Edit => shift(edit, (row) => `  ${row}`);
export const outdent = (edit: Edit): Edit => shift(edit, (row) => row.replace(/^ {1,2}/, ""));

export function duplicate(edit: Edit): Edit {
  const { rows, from, to } = span(edit);
  const copy = rows.slice(from, to + 1);
  rows.splice(to + 1, 0, ...copy);
  const by = copy.join("\n").length + 1;
  return { text: rows.join("\n"), start: edit.start + by, end: edit.end + by };
}

export function remove(edit: Edit): Edit {
  const { rows, from, to } = span(edit);
  rows.splice(from, to - from + 1);
  const text = rows.join("\n");
  return cursor(text, Math.min(text.length, startOf(rows, from)));
}

function swap(edit: Edit, by: 1 | -1): Edit {
  const { rows, from, to } = span(edit);
  if (from + by < 0 || to + by >= rows.length) return edit;
  const [other = ""] = rows.splice(by < 0 ? from - 1 : to + 1, 1);
  rows.splice(by < 0 ? to : from, 0, other);
  const shifted = by * (other.length + 1);
  return { text: rows.join("\n"), start: edit.start + shifted, end: edit.end + shifted };
}

export const up = (edit: Edit): Edit => swap(edit, -1);
export const down = (edit: Edit): Edit => swap(edit, 1);

export function arrow(edit: Edit, way: "left" | "right" | "up" | "down"): Edit {
  const { text, start, end } = edit;
  if (way === "left") return cursor(text, start === end ? Math.max(0, start - 1) : start);
  if (way === "right") return cursor(text, start === end ? Math.min(text.length, end + 1) : end);
  const rows = text.split("\n");
  const before = text.slice(0, start).split("\n");
  const row = before.length - 1 + (way === "up" ? -1 : 1);
  if (row < 0) return cursor(text, 0);
  if (row >= rows.length) return cursor(text, text.length);
  return cursor(text, startOf(rows, row) + Math.min(before.at(-1)!.length, rows[row]!.length));
}

/** Types over the selection. */
export const put = ({ text, start, end }: Edit, typed: string): Edit =>
  cursor(text.slice(0, start) + typed + text.slice(end), start + typed.length);
