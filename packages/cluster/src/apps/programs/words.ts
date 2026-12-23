/** What means nothing special in any state: taken at once, because a line can carry a file. */
const PLAIN = /[^\s$\\'"]+/y;

/** Splits a line as a shell does: quotes, backslashes, `$NAME` and `${NAME}`. */
export function words(line: string, env: Readonly<Record<string, string>> = {}): string[] {
  const out: string[] = [];
  let word: string | null = null;
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    PLAIN.lastIndex = i;
    const plainly = PLAIN.exec(line)?.[0];
    if (plainly) {
      word = (word ?? "") + plainly;
      i += plainly.length - 1;
      continue;
    }
    const ch = line[i]!;
    if (ch === "$" && quote !== "'") {
      const [all, braced, plain] = /^\$(?:\{(\w+)\}|(\w+))/.exec(line.slice(i)) ?? [];
      word ??= "";
      if (all) {
        word += env[(braced ?? plain)!] ?? "";
        i += all.length - 1;
      } else word += ch;
    } else if (ch === "\\" && quote !== "'") word = (word ?? "") + (line[++i] ?? "");
    else if (quote) {
      if (ch === quote) quote = "";
      else word += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      word ??= "";
    } else if (/\s/.test(ch)) {
      if (word !== null) out.push(word);
      word = null;
    } else word = (word ?? "") + ch;
  }
  if (word !== null) out.push(word);
  return out;
}

/** Splits at `separator` outside quotes. */
export function split(text: string, separator: RegExp): string[] {
  const parts: string[] = [];
  let at = 0;
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === "'" || ch === '"') quote = ch;
    const found = quote ? null : separator.exec(text.slice(i));
    if (found?.index === 0) {
      parts.push(text.slice(at, i));
      at = i + found[0].length;
      i = at - 1;
    }
  }
  parts.push(text.slice(at));
  return parts.map((p) => p.trim()).filter(Boolean);
}
