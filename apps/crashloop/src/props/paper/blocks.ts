/** The part of Markdown that printed pages need. */
export interface Span {
  text: string;
  style: "plain" | "bold" | "italic" | "code";
}
export interface Item {
  spans: Span[];
  /** "1." or "•". */
  mark: string;
  /** A box to tick, and whether somebody did. */
  box?: boolean;
  done?: boolean;
}
export type Block =
  | { kind: "heading"; level: number; spans: Span[] }
  | { kind: "text"; spans: Span[] }
  | { kind: "code"; lines: string[] }
  | { kind: "list"; items: Item[] };

export function parseSpans(text: string): Span[] {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s](?:[^*\n]*[^*\s])?\*)/)
    .filter(Boolean)
    .map((part) => {
      if (part.length > 4 && part.startsWith("**") && part.endsWith("**"))
        return { text: part.slice(2, -2), style: "bold" };
      if (part.length > 2 && part.startsWith("`") && part.endsWith("`"))
        return { text: part.slice(1, -1), style: "code" };
      if (/^\*[^*\s](?:[^*]*[^*\s])?\*$/.test(part))
        return { text: part.slice(1, -1), style: "italic" };
      return { text: part, style: "plain" };
    });
}

/** Line breaks inside a paragraph stay as "\n"; letters keep them, pages run on. */
export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let items: Item[] = [];
  let code: string[] | undefined;
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "text", spans: parseSpans(paragraph.join("\n")) });
    if (items.length) blocks.push({ kind: "list", items });
    [paragraph, items] = [[], []];
  };
  for (const line of text.split("\n")) {
    if (line.trim().startsWith("```")) {
      flush();
      if (code) blocks.push({ kind: "code", lines: code });
      code = code ? undefined : [];
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const item = /^\s*([-*]|\d+\.)\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "heading", level: heading[1]!.length, spans: parseSpans(heading[2]!) });
    } else if (item) {
      if (paragraph.length) flush();
      const [, mark, box, rest] = item;
      items.push({
        spans: parseSpans(rest!),
        mark: /\d/.test(mark!) ? mark! : "•",
        ...(box !== undefined && { box: true, done: box !== " " }),
      });
    } else if (line.trim() === "") flush();
    else {
      if (items.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  if (code) blocks.push({ kind: "code", lines: code });
  return blocks;
}
