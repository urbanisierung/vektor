/** The Gold Room: almost dark, so that four hundred year old gold can do what it was made for. */
import { SCULPTURES } from "../art/catalogue";
import { card } from "../art/hang";
import { ceiling, floor, linings, strip, walls } from "../build/shell";
import type { Kit } from "../look/kit";
import { local, roomOf } from "../plan";
import { benchesOf, blockBench } from "./parts";
import { LightKind } from "@vektor/engine";

export function buildGold(kit: Kit): void {
  const r = kit.room("gold");
  const { m } = r;
  const { min, max } = roomOf("gold");
  floor(r, "gold", m.concreteFloor);
  walls(r, "gold", m.ink);
  strip(r, "gold", m.black, 0, 0.09, 0.006, 0.002, 0.06);
  linings(r, "gold", m.darkSteel, { casing: 0, out: 0.01, thick: 0.02 });
  ceiling(r, "gold", m.black, max[1] - 0.05);
  // Black slats across the room hide the lamps.
  for (let z = min[2] + 0.4; z < max[2]; z += 0.42)
    r.slab(m.walnut, [min[0], max[1] - 0.29, z - 0.022], [max[0], max[1] - 0.05, z + 0.022], 0.003);
  for (const b of benchesOf("gold")) blockBench(r, b, m.lacquer, m.black);
  for (const s of SCULPTURES.filter((o) => o.room === "gold")) {
    const [h, w] = s.plinth;
    r.flat(m.black).box([s.x, 0.03, s.z], [w - 0.07, 0.03, w - 0.07]);
    r.flat(m.lacquer).box([s.x, (h + 0.06) / 2, s.z], [w, (h - 0.06) / 2, w], 0.004);
    const facing = Math.abs(s.yaw) > 2.4 ? Math.PI : 0;
    card(r, s, local([s.x, h - 0.16, s.z], facing, 0, 0, w + 0.004), facing, true);
    if (s.id === "gong") {
      // A case of glass with thin edges.
      const [q, t] = [w - 0.012, h + 0.5];
      r.flat(m.glassCase, false).box([s.x, (h + t) / 2, s.z], [q, (t - h) / 2, q]);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          r.flat(m.darkSteel, false).box(
            [s.x + x * q, (h + t) / 2, s.z + z * q],
            [0.003, (t - h) / 2, 0.003],
          );
      r.spot([s.x + 0.5, 4.2, s.z - 0.9], [s.x, h + 0.13, s.z], {
        strength: 2.2,
        outer: 0.1,
        range: 7,
      });
      r.spot([s.x - 0.9, 4.2, s.z - 0.2], [s.x, h + 0.13, s.z], {
        strength: 1.4,
        outer: 0.1,
        range: 7,
      });
      continue;
    }
    // The Buddha: one hard light from the side for the lines in the stone, one soft from the other.
    r.spot([s.x - 1.9, 4.2, s.z - 1.7], [s.x, h + 0.95, s.z], {
      strength: 2.4,
      outer: 0.25,
      range: 8,
    });
    r.spot([s.x + 1.7, 4.2, s.z - 2.1], [s.x, h + 0.85, s.z], {
      strength: 0.9,
      outer: 0.27,
      range: 8,
      tint: [1, 0.72, 0.45],
    });
    r.spot([s.x + 1.2, 4.2, s.z + 1.9], [s.x, h + 1, s.z], {
      strength: 1.1,
      outer: 0.25,
      range: 8,
    });
  }
  // A hidden line of warm light where the walls leave the floor.
  for (const [x, z, half] of [
    [min[0] + 0.12, -23.6, 5],
    [max[0] - 0.12, -23.6, 5],
  ] as const) {
    r.flat(r.glow([2.2, 1.1, 0.42]), false).box([x, 0.012, z], [0.012, 0.006, half]);
    kit.lamp(
      {
        kind: LightKind.tube,
        position: [x, 0.05, z],
        direction: [0, 0, 1],
        halfLength: half,
        color: [0.5, 0.27, 0.11],
        range: 2.6,
      },
      r.room,
      "always",
    );
  }
}
