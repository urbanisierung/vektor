import { expect, test } from "vite-plus/test";
import { boxes, buildingBlocks } from "../build/solids";
import { roomAt, ROOMS } from "../plan";
import { WAY } from "../../scripts/way.mjs";
import { createWalk, Walk } from "./walk";

test("one can walk through all rooms and back to the hall", () => {
  const sim = createWalk(boxes(buildingBlocks()), { at: [0, 0, 12], yaw: 0 });
  const seen = new Set(["foyer"]);
  for (const [name, points] of WAY) {
    for (const [tx, tz] of points) {
      let left = 60 * 12;
      for (; left > 0; left--) {
        sim.view(1);
        const [x, , z] = sim.floats as unknown as [number, number, number];
        if (Math.hypot(tx - x, tz - z) < 0.5) break;
        sim.setControls({ x: 0, y: 1, buttons: 0, yaw: Math.atan2(x - tx, z - tz), pitch: 0 });
        sim.step();
      }
      expect(left, `${name}: ${tx}, ${tz}, stands at ${sim.floats.slice(0, 3)}`).toBeGreaterThan(0);
    }
    const room = ROOMS[roomAt(sim.floats[Walk.pos]!, sim.floats[Walk.pos + 2]!)]!;
    expect(room.name).toBe(name);
    seen.add(room.id);
  }
  expect(seen.size).toBe(ROOMS.length);
});
