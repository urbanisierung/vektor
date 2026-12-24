import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, expect, test, vi } from "vite-plus/test";
import { type City, Fault, loadCity, Stat, Zone } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import type { Ghost } from "./ghost";
import { createThings } from "./things";
import { createTools } from "./tools";

let city: City;
beforeAll(async () => {
  const wasm = new URL(import.meta.resolve("@vektor/wayleave-wasm/sim.wasm"));
  city = await loadCity(readFileSync(wasm));
});
const nothing = () => {};
const plan = {
  begin: nothing,
  end: nothing,
  disc: vi.fn(),
  plate: vi.fn(),
  road: vi.fn(),
  thread: vi.fn(),
  house: vi.fn(),
};
const make = () => {
  const things = createThings(city);
  return {
    things,
    tools: createTools({ city } as Setup, { plan } as unknown as Ghost, things, () => 0),
  };
};
const roads = () => {
  city.refresh();
  return city.roads().words.length / 10;
};
beforeEach(() => {
  city.found(1);
  city.refresh();
  vi.clearAllMocks();
});
type Tools = ReturnType<typeof make>["tools"];
const drag = (tools: Tools, a: readonly [number, number], b: readonly [number, number]) => {
  tools.press(a);
  tools.move(b);
  tools.show();
  tools.release(b, false);
};

const painted = () => {
  const { words } = city.plots();
  let n = 0;
  for (let o = 2; o < words.length; o += 4) if (words[o]! & 0xff) n++;
  return n;
};

test("a road by dragging, and the next goes on from its end until a tap", () => {
  const { tools } = make();
  tools.pick({ do: "road", kind: 1 });
  const before = roads();
  drag(tools, [-1500, -200], [-1300, -200]);
  expect(roads()).toBe(before + 1);
  expect(tools.start![0]).toBeCloseTo(-1300, 0);
  tools.move([-1300, -400]);
  tools.show();
  expect(tools.fault).toBe(Fault.none);
  expect(tools.cost).toBeGreaterThan(0);
  drag(tools, [-1300, -400], [-1300, -400]);
  expect(roads()).toBeGreaterThan(before + 1);
  drag(tools, [-1300, -400], [-1300, -400]);
  expect(tools.start).toBeNull();
});
test("a finger's road waits for a yes, and its bend can be moved", () => {
  const { tools } = make();
  tools.pick({ do: "road", kind: 0 });
  const before = roads();
  tools.press([-1500, -200]);
  tools.move([-1300, -200]);
  tools.release([-1300, -200], true);
  expect([tools.waiting, roads()]).toEqual([true, before]);
  tools.grip(1, [-1400, -240]);
  expect(tools.confirm()).toBe(true);
  expect(roads()).toBe(before + 1);
  const curve = city.roads().floats.slice(-10);
  expect(curve[5]).toBeCloseTo(-280, 0);
});
test("cancel gives up what was begun, then says that nothing was", () => {
  const { tools } = make();
  tools.pick({ do: "road", kind: 0 });
  tools.press([-1500, -200]);
  expect(tools.cancel()).toBe(true);
  expect(tools.cancel()).toBe(false);
});
test("brush, box and road paint plots; painted land is no fault", () => {
  const { tools } = make();
  tools.pick({ do: "road", kind: 1 });
  drag(tools, [-1500, -200], [-1100, -200]);
  tools.pick({ do: "zone", zone: Zone.houses });
  tools.press([-1450, -170]);
  tools.release([-1450, -170], false);
  const one = painted();
  expect(one).toBeGreaterThan(0);
  tools.press([-1450, -170]);
  tools.show();
  expect(tools.fault).toBe(Fault.none);
  tools.move([-1300, -170]);
  tools.release([-1300, -170], false);
  expect(painted()).toBeGreaterThan(one * 2);
  city.act({ do: "undo" });
  expect(painted()).toBe(one);
  tools.pick({ do: "zone", zone: Zone.shops });
  tools.zoneWay = "road";
  drag(tools, [-1200, -190], [-1200, -190]);
  expect(painted()).toBeGreaterThan(400);
  tools.pick({ do: "zone", zone: Zone.none });
  tools.zoneWay = "box";
  drag(tools, [-1520, -260], [-1080, -140]);
  expect(painted()).toBe(0);
});
test("far from any road a zone says why nothing happens", () => {
  const { tools } = make();
  tools.pick({ do: "zone", zone: Zone.houses });
  tools.move([900, 900]);
  tools.show();
  expect(tools.fault).toBe(Fault.noRoad);
});
test("the costly goes only after a second word", () => {
  const { tools, things } = make();
  tools.pick({ do: "road", kind: 1 });
  drag(tools, [-1500, -200], [-1100, -200]);
  tools.pick({ do: "place", item: 3 });
  drag(tools, [-1300, -170], [-1300, -170]);
  city.refresh();
  const house = things.houseAt(-1300, -175)!;
  expect(house.item).toBe(4);
  tools.pick({ do: "remove" });
  drag(tools, [house.x, house.z], [house.x, house.z]);
  expect(tools.waiting).toBe(true);
  expect(plan.house).toHaveBeenCalled();
  tools.confirm();
  city.refresh();
  expect(things.houseAt(house.x, house.z)).toBeNull();
});
test("a grid and a freehand road become roads the sim accepts", () => {
  const { tools } = make();
  tools.pick({ do: "road", kind: 0 });
  tools.roadWay = "grid";
  const money = city.stats[Stat.money]!;
  drag(tools, [-1500, -200], [-1300, -380]);
  expect(roads()).toBeGreaterThan(9);
  city.refresh();
  expect(city.stats[Stat.money]).toBeLessThan(money);
  tools.pick({ do: "road", kind: 0 });
  tools.roadWay = "free";
  const before = roads();
  tools.press([-1300, -200]);
  for (let i = 1; i < 30; i++) tools.move([-1300 + i * 8, -200 + 40 * Math.sin(i / 5)]);
  tools.release([-1060, -200], false);
  expect(roads()).toBeGreaterThan(before + 1);
});

test("an upgrade paints along roads, a roundabout goes where they cross", () => {
  const { tools, things } = make();
  tools.pick({ do: "road", kind: 0 });
  drag(tools, [-1500, -200], [-1100, -200]);
  tools.cancel();
  drag(tools, [-1300, -400], [-1300, 0]);
  tools.pick({ do: "upgrade", kind: 4 });
  tools.move([-1450, -200]);
  tools.show();
  expect([tools.fault, tools.cost > 0]).toEqual([Fault.none, true]);
  tools.press([-1450, -200]);
  tools.move([-1150, -200]);
  tools.release([-1150, -200], false);
  city.refresh();
  expect(things.roadAt([-1450, -200], 1)!.way.kind).toBe(4);
  expect(things.roadAt([-1150, -200], 1)!.way.kind).toBe(4);
  tools.pick({ do: "circle" });
  const before = roads();
  tools.move([-1300, -200]);
  tools.show();
  expect(tools.fault).toBe(Fault.none);
  drag(tools, [-1300, -200], [-1300, -200]);
  expect(roads()).toBeGreaterThan(before);
});
test("reach runs along streets and ends where it says", () => {
  const { tools, things } = make();
  tools.pick({ do: "road", kind: 0 });
  drag(tools, [-1500, -200], [-1100, -200]);
  city.refresh();
  const long = things
    .reach([-1300, -190], 100)
    .reduce((sum, [[a, , c]]) => sum + Math.hypot(c[0] - a[0], c[1] - a[1]), 0);
  expect(long).toBeGreaterThan(190);
  expect(long).toBeLessThan(410);
});
test("what stands in the way of a road is shown in red", () => {
  const { tools } = make();
  tools.pick({ do: "road", kind: 1 });
  drag(tools, [-1500, -200], [-1100, -200]);
  tools.pick({ do: "place", item: 3 });
  drag(tools, [-1300, -170], [-1300, -170]);
  city.refresh();
  tools.pick({ do: "road", kind: 0 });
  tools.press([-1300, -300]);
  tools.move([-1300, -60]);
  tools.show();
  expect(plan.house.mock.calls.length > 0 || tools.fault !== Fault.none).toBe(true);
});

test("the model of an item follows the hand, and goes with the tool", () => {
  const { tools } = make();
  tools.pick({ do: "road", kind: 1 });
  drag(tools, [-1500, -200], [-1100, -200]);
  tools.model = vi.fn();
  tools.pick({ do: "place", item: 3 });
  tools.move([-1300, -170]);
  tools.show();
  expect(tools.model).toHaveBeenLastCalledWith(3, expect.objectContaining({ fits: true }));
  tools.pick({ do: "look" });
  expect(tools.model).toHaveBeenLastCalledWith(0, null);
});
