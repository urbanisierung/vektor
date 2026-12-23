import { describe, expect, test } from "vite-plus/test";
import { EXAMPLE } from "@vektor/incidents/example";
import { type Block, type Inline, looksLikeCommand, parseInline, parseMarkdown } from "./markdown";

const textOf = (inlines: readonly Inline[]): string =>
  inlines.map((i) => ("children" in i ? textOf(i.children) : i.text)).join("");

const allText = (block: Block): string => {
  switch (block.type) {
    case "code":
      return "";
    case "list":
      return block.items.map(textOf).join(" ");
    case "table":
      return [block.header, ...block.rows].flat().map(textOf).join(" ");
    default:
      return textOf(block.inlines);
  }
};

describe("parseInline", () => {
  test("code, bold, italics and links", () => {
    expect(parseInline("a `b` **c** *d* [e](http://x)")).toEqual([
      { type: "text", text: "a " },
      { type: "code", text: "b" },
      { type: "text", text: " " },
      { type: "bold", children: [{ type: "text", text: "c" }] },
      { type: "text", text: " " },
      { type: "italic", children: [{ type: "text", text: "d" }] },
      { type: "text", text: " " },
      { type: "link", children: [{ type: "text", text: "e" }] },
    ]);
  });
  test("underscores in names and lonely stars are text", () => {
    expect(parseInline("set DB_PASS_WORD to 2 * 3 * 4")).toEqual([
      { type: "text", text: "set DB_PASS_WORD to 2 * 3 * 4" },
    ]);
  });
});

describe("parseMarkdown", () => {
  test("headings, paragraphs and lists", () => {
    const blocks = parseMarkdown("## Title\n\none\ntwo\n\n- a\n- b\n  more\n\n1. c\n2. d");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "list", "list"]);
    expect(blocks[0]).toMatchObject({ level: 2 });
    expect(allText(blocks[1]!)).toBe("one two");
    expect(blocks[2]).toMatchObject({ ordered: false });
    expect(allText(blocks[2]!)).toBe("a b more");
    expect(blocks[3]).toMatchObject({ ordered: true, start: 1 });
  });
  test("fenced code keeps its lines, also when unclosed", () => {
    expect(parseMarkdown("```sh\nkubectl get pods\n\n  # x\n```\nafter")).toEqual([
      { type: "code", text: "kubectl get pods\n\n  # x" },
      { type: "paragraph", inlines: [{ type: "text", text: "after" }] },
    ]);
    expect(parseMarkdown("```\nls")).toEqual([{ type: "code", text: "ls" }]);
  });
  test("tables, with pipes inside code", () => {
    const [table] = parseMarkdown("| Do | Type |\n|---|:--|\n| count | `ps | wc -l` |");
    expect(table).toMatchObject({ type: "table" });
    expect(table?.type === "table" && table.rows[0]?.[1]).toEqual([
      { type: "code", text: "ps | wc -l" },
    ]);
  });
  test("every page of the example pack parses without leftover marks", () => {
    for (const page of EXAMPLE.pages ?? []) {
      const blocks = parseMarkdown(page.text);
      expect(blocks.length, page.id).toBeGreaterThan(0);
      for (const block of blocks) expect(allText(block), page.id).not.toMatch(/\*\*|`/);
    }
  });
});

describe("looksLikeCommand", () => {
  test("commands with arguments", () => {
    for (const command of [
      "kubectl get pods -n console",
      "k get po",
      "$ helm list",
      "echo -n hi | base64",
    ])
      expect(looksLikeCommand(command), command).toBe(true);
  });
  test("names and values are not commands", () => {
    for (const other of ["vault", "k", "data", "CrashLoopBackOff", "READY 0/1", "-n"])
      expect(looksLikeCommand(other), other).toBe(false);
  });
});
