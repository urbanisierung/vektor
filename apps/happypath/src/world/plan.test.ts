import { describe, expect, it } from "vite-plus/test";
import { CASES, loadCase, loadMinistry } from "../cases";
import { begin, doors } from "../rules/play";
import { gapTo, Plan, SCALE } from "./plan";
import { Walk } from "./walk";

const all = [...CASES.map(loadCase), loadMinistry()];

describe("the world that a diagram becomes", () => {
  it("keeps the drawing: what is right of something in the file is right of it in the world", () => {
    const plan = new Plan(loadCase("letter"));
    const [a, b] = [plan.places.get("read")!, plan.places.get("stamped")!];
    expect(b.x - a.x).toBeCloseTo((390 - 200) * SCALE);
    expect(b.z - a.z).toBeCloseTo(0);
    expect(plan.places.get("counter")!.z).toBeGreaterThan(a.z);
  });

  it("gives each kind of shape its form", () => {
    const { places } = new Plan(loadCase("letter"));
    expect(places.get("found")!.form).toBe("disc");
    expect(places.get("stamped")!.form).toBe("diamond");
    expect(places.get("read")!.form).toBe("slab");
  });

  it("lets every way start and end at its two places", () => {
    for (const c of all) {
      const plan = new Plan(c);
      for (const flow of c.flows.values()) {
        const way = plan.way(flow, flow.to);
        const [from, to] = [plan.startOf(flow), plan.entryOf(flow.to)];
        expect(gapTo(from, way.xs[0]!, way.zs[0]!), `${c.name} ${flow.id} from`).toBeLessThan(0.6);
        const n = way.xs.length - 1;
        expect(gapTo(to, way.xs[n]!, way.zs[n]!), `${c.name} ${flow.id} to`).toBeLessThan(0.6);
      }
    }
  });

  it("never makes a way steeper than a hare likes", () => {
    for (const c of all) {
      const plan = new Plan(c);
      for (const flow of c.flows.values()) {
        const way = plan.way(flow, flow.to);
        const rise = Math.abs(way.ys.at(-1)! - way.ys[0]!);
        expect(rise / way.length, `${c.name} ${flow.id}`).toBeLessThan(0.3);
      }
    }
  });

  it("puts the end of a subprocess on its way out", () => {
    const c = loadCase("tape");
    const plan = new Plan(c);
    const s = { ...begin(c), tokens: [{ ...begin(c).tokens[0]!, at: "leave" }] };
    const [door] = doors(c, s, s.tokens[0]!);
    const way = plan.route(door!.flow, door!.to, "leave");
    const leave = plan.places.get("leave")!;
    expect(Math.hypot(way.xs[0]! - leave.x, way.zs[0]! - leave.z)).toBeLessThan(0.1);
  });

  it("draws a flow anew to another place", () => {
    const c = loadCase("letter");
    const plan = new Plan(c);
    const way = plan.way(c.flows.get("f4")!, "counter");
    expect(gapTo(plan.places.get("counter")!, way.xs.at(-1)!, way.zs.at(-1)!)).toBeLessThan(0.6);
    // Over the others, not through them.
    expect(Math.max(...way.ys)).toBeGreaterThan(plan.places.get("counter")!.y + 1);
  });
});

const stand = () => {
  const c = loadCase("letter");
  const plan = new Plan(c);
  const walk = new Walk(plan);
  const s = begin(c);
  walk.at("found", doors(c, s, s.tokens[0]!));
  return walk;
};

describe("walking", () => {
  it("does not let anybody into the water", () => {
    const walk = stand();
    for (let i = 0; i < 200; i++) walk.move(0, -0.2);
    const p = walk.plan.places.get("found")!;
    expect(gapTo(p, walk.x, walk.z)).toBeLessThan(walk.rim + 0.01);
    expect(walk.reached).toBeNull();
  });
  it("says which flow has been walked to its end", () => {
    const walk = stand();
    for (let i = 0; i < 200 && !walk.reached; i++) walk.move(0.1, 0);
    expect(walk.reached).toBe("f1");
    expect(walk.y).toBeCloseTo(walk.plan.places.get("read")!.y, 1);
  });
  it("stops at a gate that is closed", () => {
    const c = loadCase("letter");
    const plan = new Plan(c);
    const walk = new Walk(plan);
    const s = { ...begin(c), tokens: [{ ...begin(c).tokens[0]!, at: "stamped" }] };
    walk.at("stamped", doors(c, s, s.tokens[0]!));
    for (let i = 0; i < 300; i++) walk.move(0.02, 0.1);
    expect(walk.reached).not.toBe("f5");
  });
  it("finds the way by itself, too", () => {
    const walk = stand();
    walk.follow = "f1";
    for (let i = 0; i < 400 && !walk.reached; i++) walk.auto(0.1);
    expect(walk.reached).toBe("f1");
  });
});

it("a bridge of rope turns softly, never on the spot, and ends where its line ends", () => {
  for (const name of CASES) {
    const c = loadCase(name);
    const plan = new Plan(c);
    for (const flow of c.flows.values()) {
      if (!flow.loose) continue;
      const { xs, zs } = plan.way(flow, flow.to);
      const end = flow.points.at(-1)!;
      expect(Math.hypot(xs.at(-1)! - plan.x(end.x), zs.at(-1)! - plan.z(end.y))).toBeLessThan(0.01);
      for (let i = 1; i < xs.length - 1; i++) {
        const a = Math.atan2(xs[i]! - xs[i - 1]!, zs[i]! - zs[i - 1]!);
        const b = Math.atan2(xs[i + 1]! - xs[i]!, zs[i + 1]! - zs[i]!);
        expect(Math.cos(a - b), `${flow.id} at ${i}`).toBeGreaterThan(0.85);
      }
    }
  }
});
