/** As much Markdown as a handbook page needs, read into a small tree. No HTML anywhere. */

export type Inline =
  | { readonly type: "text" | "code"; readonly text: string }
  | { readonly type: "bold" | "italic" | "link"; readonly children: readonly Inline[] };

export type Block =
  | { readonly type: "heading"; readonly level: number; readonly inlines: readonly Inline[] }
  | { readonly type: "paragraph"; readonly inlines: readonly Inline[] }
  | {
      readonly type: "list";
      readonly ordered: boolean;
      readonly start: number;
      readonly items: readonly (readonly Inline[])[];
    }
  | { readonly type: "code"; readonly text: string }
  | {
      readonly type: "table";
      readonly header: readonly (readonly Inline[])[];
      readonly rows: readonly (readonly (readonly Inline[])[])[];
    };

/** Code, bold, link, italics with stars, italics with underscores (never inside a word). */
const INLINE =
  /`([^`\n]+)`|\*\*((?:`[^`]*`|(?!\*\*)[^`])+)\*\*|\[([^\]]+)\]\([^)\s]*\)|\*(?![\s*])((?:`[^`]*`|[^*`])+)(?<!\s)\*|(?<!\w)_(?![\s_])([^_`]+)(?<!\s)_(?!\w)/g;

export function parseInline(text: string): Inline[] {
  const inlines: Inline[] = [];
  let end = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > end) inlines.push({ type: "text", text: text.slice(end, match.index) });
    const [all, code, bold, link, star, underscore] = match;
    if (code !== undefined) inlines.push({ type: "code", text: code });
    else if (bold !== undefined) inlines.push({ type: "bold", children: parseInline(bold) });
    else if (link !== undefined) inlines.push({ type: "link", children: parseInline(link) });
    else inlines.push({ type: "italic", children: parseInline(star ?? underscore ?? "") });
    end = match.index + all.length;
  }
  if (end < text.length) inlines.push({ type: "text", text: text.slice(end) });
  return inlines;
}

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const ITEM = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/;
const ROW = /^\s*\|.*\|\s*$/;
const RULE = /^\s*\|[\s:|-]+\|\s*$/;

/** The cells of a table row. A pipe inside a code span belongs to the code. */
const cells = (row: string): Inline[][] =>
  (
    row
      .trim()
      .slice(1, -1)
      .match(/(?:`[^`]*`|\\\||[^|])+|(?<=\|)(?=\|)/g) ?? []
  ).map((cell) => parseInline(cell.replaceAll("\\|", "|").trim()));

export function parseMarkdown(text: string): Block[] {
  const lines = text.split(/\r?\n/);
  const blocks: Block[] = [];
  let at = 0;
  const line = (): string => lines[at] ?? "";
  const startsBlock = (): boolean =>
    FENCE.test(line()) || HEADING.test(line()) || ITEM.test(line()) || ROW.test(line());

  while (at < lines.length) {
    if (line().trim() === "") {
      at += 1;
    } else if (FENCE.test(line())) {
      const code: string[] = [];
      for (at += 1; at < lines.length && !FENCE.test(line()); at += 1) code.push(line());
      at += 1;
      blocks.push({ type: "code", text: code.join("\n") });
    } else if (HEADING.test(line())) {
      const [, marks = "", title = ""] = HEADING.exec(line()) ?? [];
      blocks.push({ type: "heading", level: marks.length, inlines: parseInline(title) });
      at += 1;
    } else if (ROW.test(line()) && RULE.test(lines[at + 1] ?? "")) {
      const header = cells(line());
      const rows: Inline[][][] = [];
      for (at += 2; at < lines.length && ROW.test(line()); at += 1) rows.push(cells(line()));
      blocks.push({ type: "table", header, rows });
    } else if (ITEM.test(line())) {
      const [, bullet, number] = ITEM.exec(line()) ?? [];
      const ordered = bullet === undefined;
      const items: string[] = [];
      while (at < lines.length) {
        const item = ITEM.exec(line());
        if (item && (item[1] === undefined) === ordered) items.push(item[3] ?? "");
        else if (!item && /^\s+\S/.test(line()) && !FENCE.test(line()))
          items.push(`${items.pop() ?? ""} ${line().trim()}`);
        else break;
        at += 1;
      }
      blocks.push({
        type: "list",
        ordered,
        start: Number(number ?? 1),
        items: items.map(parseInline),
      });
    } else {
      const words = [line().trim()];
      for (at += 1; at < lines.length && line().trim() !== "" && !startsBlock(); at += 1)
        words.push(line().trim());
      blocks.push({ type: "paragraph", inlines: parseInline(words.join(" ")) });
    }
  }
  return blocks;
}

const PROGRAMS = new Set(
  (
    "kubectl k helm curl wget vault psql pg_dump pg_restore redis-cli rabbitmqctl openssl crictl etcdctl " +
    "argocd nslookup dig echo cat grep base64 git ssh vi env printenv ls df du journalctl systemctl nc"
  ).split(" "),
);

/** Worth a click to copy: a known program with something after it. */
export function looksLikeCommand(text: string): boolean {
  const [program = "", ...rest] = text
    .trim()
    .replace(/^\$\s+/, "")
    .split(/\s+/);
  return PROGRAMS.has(program) && rest.length > 0;
}
