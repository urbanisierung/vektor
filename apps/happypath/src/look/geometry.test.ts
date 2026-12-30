import { expect, test } from "vite-plus/test";
import { CASES, loadCase } from "../cases";
import { inBox, rounded, thread, trackOf } from "./geometry";

test.each(CASES)("%s: every line begins and ends at its shapes, redrawn or not", (id) => {
  const c = loadCase(id);
  const targets = [...c.nodes.values()].filter((n) => n.kind === "task");
  for (const flow of c.flows.values()) {
    const from = c.nodes.get(flow.from)!.box;
    for (const to of [c.nodes.get(flow.to)!, ...targets]) {
      const { points } =
        to.id === flow.to ? trackOf(rounded(flow.points, 24)) : thread(flow, to.box);
      expect(inBox(from, points[0]!, 1), flow.id).toBe(true);
      expect(inBox(to.box, points[points.length - 1]!, 1), `${flow.id} to ${to.id}`).toBe(true);
    }
  }
});

test.each(CASES)("%s: shapes do not overlap", (id) => {
  const c = loadCase(id);
  const nodes = [...c.nodes.values()].filter((n) => n.kind !== "sub" && n.kind !== "boundary");
  for (const a of nodes)
    for (const b of nodes) {
      if (a === b) continue;
      const apart =
        a.box.x + a.box.w <= b.box.x ||
        b.box.x + b.box.w <= a.box.x ||
        a.box.y + a.box.h <= b.box.y ||
        b.box.y + b.box.h <= a.box.y;
      expect(apart, `${a.id} and ${b.id}`).toBe(true);
    }
});
