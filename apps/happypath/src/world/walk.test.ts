import { expect, test } from "vite-plus/test";
import { CASES, loadCase } from "../cases";
import { begin, doors } from "../rules/play";
import { Plan } from "./plan";
import { type Block, gapToBlock, Walk } from "./walk";

test("a block keeps one out on every side", () => {
  const b: Block = { x: 0, z: 0, yaw: 0.6, hw: 2, hd: 1 };
  const out = { x: 0, z: 0 };
  expect(gapToBlock(b, 0, 0, out)).toBeLessThan(0);
  for (let i = 0; i < 12; i++) {
    const [x, z] = [Math.cos(i) * 4, Math.sin(i) * 4];
    const gap = gapToBlock(b, x, z, out);
    expect(gap).toBeGreaterThan(1.5);
    expect(gapToBlock(b, x - out.x * gap * 0.99, z - out.z * gap * 0.99, out)).toBeCloseTo(
      gap * 0.01,
      4,
    );
  }
});

test.each(CASES)("%s: every way can be walked by itself, around what stands there", (name) => {
  const c = loadCase(name);
  const plan = new Plan(c);
  const blocks = new Map<string, Block[]>();
  for (const p of plan.places.values())
    if (p.form === "slab" && !plan.courts.has(p.id))
      blocks.set(p.id, [
        { x: p.x + p.hw * 0.4, z: p.z - p.hd * 0.4, yaw: 0.2, hw: p.hw * 0.45, hd: p.hd * 0.35 },
      ]);
  const walk = new Walk(plan, blocks);
  const state = begin(c);
  for (const node of c.nodes.values()) {
    if (plan.courts.has(node.id)) continue;
    const token = { ...state.tokens[0]!, at: node.id, ready: true };
    for (const { flow, to } of doors(c, state, token)) {
      walk.at(node.id, [{ flow, to, open: true }]);
      walk.follow = flow.id;
      let steps = 0;
      while (walk.reached === null && steps++ < 1500) walk.auto(0.1);
      expect([flow.id, walk.reached]).toEqual([flow.id, flow.id]);
    }
  }
});
