import { expect, test } from "vite-plus/test";
import { ahead, areaOf } from "../plan";
import { DESIGNS } from "./index";

const PLACES = { vault: 3, controlplane: 3, security: 3, legacy: 3, deadend: 0 } as const;

test("the vault, chapel, security and old rooms are furnished and have spots for props", () => {
  for (const [id, before] of Object.entries(PLACES) as [keyof typeof PLACES, number][]) {
    expect(DESIGNS[id], id).toBeDefined();
    expect(areaOf(id).spots.length, id).toBeGreaterThanOrEqual(before + 6);
  }
});

test("every table spot lies on the top of something", () => {
  for (const id of Object.keys(PLACES) as (keyof typeof PLACES)[])
    for (const s of areaOf(id).spots.filter((spot) => spot.on === "table")) {
      const [x, y, z] = ahead(s, s.up!);
      const held = DESIGNS[id]!.solids.some(
        ({ min, max }) =>
          x >= min[0] && x <= max[0] && z >= min[2] && z <= max[2] && Math.abs(max[1] - y) < 0.02,
      );
      expect(held, `${id}/${s.name}`).toBe(true);
    }
});
