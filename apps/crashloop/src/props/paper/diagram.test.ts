import { describe, expect, it } from "vite-plus/test";
import { diagram } from "./diagram";

describe("diagram", () => {
  it("merges boxes by name and orders them along the arrows", () => {
    const { nodes, edges } = diagram(["web -> api -> db", "worker → db", "api -> queue"]);
    expect(nodes.map((n) => [n.name, n.column, n.row])).toEqual([
      ["web", 0, 0],
      ["api", 1, 0],
      ["db", 2, 0],
      ["worker", 0, 1],
      ["queue", 2, 1],
    ]);
    expect(edges).toHaveLength(4);
  });
  it("survives a circle", () => {
    const { nodes } = diagram(["retry -> fail -> retry"]);
    expect(nodes.map((n) => n.column)).toEqual([0, 1]);
  });
});
