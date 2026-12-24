import { describe, expect, it } from "vite-plus/test";
import { parseBlocks, parseSpans } from "./blocks";

describe("parseBlocks", () => {
  it("knows headings, paragraphs, code and lists", () => {
    const blocks = parseBlocks(
      "## Restarting\nTry it\nagain.\n\n```bash\nkubectl get pods\n\n# not a heading\n```\n- [ ] one\n- [x] two\n\n1. three",
    );
    expect(blocks.map((b) => b.kind)).toEqual(["heading", "text", "code", "list", "list"]);
    expect(blocks[1]).toMatchObject({ spans: [{ text: "Try it\nagain." }] });
    expect(blocks[2]).toEqual({ kind: "code", lines: ["kubectl get pods", "", "# not a heading"] });
    expect(blocks[3]).toMatchObject({ items: [{ box: true, done: false }, { done: true }] });
    expect(blocks[4]).toMatchObject({ items: [{ mark: "1." }] });
  });
  it("closes a code block that nobody closed", () => {
    expect(parseBlocks("```\nrm")).toEqual([{ kind: "code", lines: ["rm"] }]);
  });
  it("marks bold and code, and leaves lone stars alone", () => {
    expect(parseSpans("a **b** `c` 2*3")).toEqual([
      { text: "a ", style: "plain" },
      { text: "b", style: "bold" },
      { text: " ", style: "plain" },
      { text: "c", style: "code" },
      { text: " 2*3", style: "plain" },
    ]);
  });
});

it("single stars are italics, the stars of a timetable are not", () => {
  expect(parseSpans("*It is not DNS.* at 0 9 * * 5")).toEqual([
    { text: "It is not DNS.", style: "italic" },
    { text: " at 0 9 * * 5", style: "plain" },
  ]);
});
