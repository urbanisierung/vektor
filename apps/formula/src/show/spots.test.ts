import { expect, test } from "vite-plus/test";
import { spotAt } from "../venue/plan";
import { lineUp } from "./spots";
import { circuit } from "./testing";

test("cameras hand the cars on around the whole lap, and see them", async () => {
  const { road, ground, venue, barriers, air } = await circuit();
  const { takes, covers } = lineUp(road, ground, { venue, barriers }, air);
  expect(covers).toBeGreaterThan(0.95);
  for (const list of takes) {
    expect(list.length).toBeGreaterThan(8);
    for (const { camera, from, to, sees } of list) {
      expect(sees[0]).toBeLessThanOrEqual(from + 0.1);
      expect(sees[1]).toBeGreaterThanOrEqual(to - 0.1);
      for (let s = from; s < to; s += 7) {
        const car = spotAt(road, s, 0.01);
        expect(
          air.clear(camera.x, camera.y, camera.z, car.x, car.y + 0.5, car.z, camera.tower ? 4 : 2),
        ).toBe(true);
      }
    }
  }
  // Three laps, three programmes.
  const [a, b] = takes.map((list) => new Set(list.map((t) => t.camera)));
  expect([...b!].filter((c) => a!.has(c)).length).toBeLessThan(b!.size * 0.4);
});

test("nothing is seen through a wood, a stand or a bridge", async () => {
  const { road, air, venue } = await circuit();
  const { s, side, behind } = venue.tribunes[0]!;
  const back = spotAt(road, s, (side === "left" ? -1 : 1) * (behind + 60));
  const car = spotAt(road, s, 0.01);
  expect(air.clear(back.x, back.y + 5, back.z, car.x, car.y + 0.5, car.z)).toBe(false);
  // From above the bridge down to the other side of it.
  const [here, there] = [spotAt(road, 640 - 12, 0.01), spotAt(road, 640 + 12, 0.01)];
  expect(air.clear(here.x, here.y + 14, here.z, there.x, there.y + 0.5, there.z)).toBe(false);
  expect(air.clear(here.x, here.y + 3, here.z, there.x, there.y + 0.5, there.z)).toBe(true);
});

test("on a road that crosses itself nobody films through the bridge", async () => {
  const { road, ground, venue, barriers, air } = await circuit(3);
  const { takes, covers } = lineUp(road, ground, { venue, barriers }, air);
  expect(covers).toBeGreaterThan(0.9);
  for (const { camera, from, to } of takes.flat())
    for (let s = from; s < to; s += 7) {
      const car = spotAt(road, s, 0.01);
      expect(
        air.clear(camera.x, camera.y, camera.z, car.x, car.y + 0.5, car.z, camera.tower ? 4 : 2),
      ).toBe(true);
    }
  // From above the upper road down to the lower one, and along the lower one under it.
  const [over, near, far] = [
    spotAt(road, 4688, 0.01),
    spotAt(road, 2290, 0.01),
    spotAt(road, 2324, 0.01),
  ];
  expect(air.clear(over.x, over.y + 12, over.z, far.x, far.y + 0.5, far.z)).toBe(false);
  expect(air.clear(near.x, near.y + 1.5, near.z, far.x, far.y + 0.5, far.z)).toBe(true);
});
