import { expect, test } from "vite-plus/test";
import { CASES, loadCase } from "../cases";
import { begin } from "../rules/play";
import { along, boundsOf, distanceTo, flowTrack, inBox, trackOf } from "./geometry";

test("walks along a line at even speed", () => {
  const track = trackOf([
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 30 },
  ]);
  expect(track.length).toBe(40);
  expect(along(track, 5)).toMatchObject({ x: 5, y: 0, angle: 0 });
  expect(along(track, 25)).toMatchObject({ x: 10, y: 15 });
  expect(along(track, 99)).toMatchObject({ x: 10, y: 30 });
  expect(distanceTo(track, { x: 13, y: 10 })).toBe(3);
});

test.each(CASES)("%s: every line begins and ends at its shapes, redrawn or not", (id) => {
  const c = loadCase(id);
  const targets = [...c.nodes.values()].filter((n) => n.kind === "task");
  for (const flow of c.flows.values()) {
    const from = c.nodes.get(flow.from)!.box;
    for (const to of [c.nodes.get(flow.to)!, ...targets]) {
      const s = begin(c);
      if (to.id !== flow.to) s.targets[flow.id] = to.id;
      const { points } = flowTrack(c, s, flow);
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
  const { w, h } = boundsOf(c);
  expect(w).toBeLessThan(580);
  expect(h).toBeLessThan(860);
});
