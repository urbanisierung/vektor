/** What jackdaws sit on: a rod of old iron with a curl, from the roof below. */
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { limb } from "./shape";

/** How high the ground is at x; `none` where there is none. */
export function ground(level: Level, x: number, below: number, none: number): number {
  let top = none;
  for (const s of level.solids)
    if (x > s.x && x < s.x + s.w && s.y + s.h <= below) top = Math.max(top, s.y + s.h);
  for (const r of level.ramps)
    if (x > r.x && x < r.x + r.w) {
      const y = r.y0 + ((r.y1 - r.y0) * (x - r.x)) / r.w;
      if (y <= below) top = Math.max(top, y);
    }
  return top;
}

export function perches(kit: Kit, level: Level): void {
  const model = new Model();
  const iron = model.round(
    kit.stuff.of("metal", 0x4a4644, { metallic: 0.7, roughness: 0.9, tiling: 0.9 }),
  );
  for (const { kind, x: right, y, reach } of level.foes) {
    if (kind !== "jackdaw") continue;
    for (const [x, side] of [
      [right, 1],
      [right - reach, -1],
    ] as const) {
      const foot = ground(level, x, y, -9) - 0.1;
      const z = -0.75;
      const path: V3[] = [];
      for (let k = 0; k <= 10; k++)
        path.push([x + side * 0.12, foot + ((y - 0.5 - foot) * k) / 10, z]);
      limb(iron, path, (t) => 0.06 - 0.022 * t, 8);
      ball(iron, [x + side * 0.12, foot + 0.12, z], [0.17, 0.09, 0.17], 12);
      ball(iron, [x + side * 0.12, y - 0.5, z], [0.075, 0.075, 0.075], 10);
      // The bar it sits on comes forward out of a bow, with a curl to the other side.
      const bow = Array.from({ length: 13 }, (_, k): V3 => {
        const t = k / 12;
        return [
          x + side * 0.12 * (1 - t),
          y - 0.5 + 0.46 * Math.sin(Math.min(1, t * 1.5) * 1.57),
          z + 1.15 * t * t,
        ];
      });
      limb(iron, bow, (t) => 0.036 - 0.004 * t, 8);
      ball(iron, bow.at(-1)!, [0.055, 0.055, 0.055], 10);
      const curl = Array.from({ length: 22 }, (_, k): V3 => {
        const t = k / 21;
        const a = -Math.PI / 2 + t * 7.4;
        const r = 0.34 * (1 - t * 0.78);
        return [
          x + side * (0.12 + 0.34 + Math.cos(a) * r - 0.0),
          y - 0.95 + 0.34 + Math.sin(a) * r,
          z,
        ];
      });
      limb(iron, curl, (t) => 0.026 - 0.014 * t, 7);
    }
  }
  if (model.parts.size > 0) kit.place(model);
}
