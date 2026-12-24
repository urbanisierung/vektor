/** What clinic, hospital, fire and police share: bands, windows in plain walls, dark halls, crosses, lamps, the joke people. */
import type { Outline, V3 } from "@vektor/shell/shape";
import type { Kit, Level } from "../kit/model";
import { circle, grown, type Spot, vehicle } from "../kit/parts";
import type { StuffName } from "../kit/stuffs";

/** A ring of stone or tiles around a house, proud of the wall; seen from far as well, so that the outline keeps its stripes. */
export function band(
  kit: Kit,
  outline: Outline,
  from: number,
  to: number,
  stuff: StuffName = "teal",
  proud = 0.1,
): void {
  const out = grown(outline, proud);
  kit.near(stuff).walls(out, { from, to, top: false });
  // Only the ledge is closed, not the whole roof inside it.
  kit.near(stuff).flat(out, to, true, [outline]);
  kit.near(stuff).flat(out, from, false, [outline]);
  kit.far(stuff).walls(grown(outline, proud + 0.05), { from, to, top: false });
}
/** A window in a wall that has none of its own: stone around, sill and lintel proud of it, dark or lit glass, a cross of wood. */
export function pane(
  kit: Kit,
  { at, yaw = 0 }: Spot,
  wide: number,
  high: number,
  {
    trim = "stone",
    glass = "glass",
    bars = false,
    round = false,
  }: { trim?: StuffName; glass?: StuffName; bars?: boolean; round?: boolean } = {},
): void {
  kit.at(at, yaw, (k) => {
    k.near(glass).box([0, high / 2, -0.03], [wide, high, 0.06], false);
    k.near(trim).box([0, -0.08, -0.1], [wide + 0.4, 0.16, 0.24]);
    if (round) {
      const arc = Array.from({ length: 9 }, (_, i): V3 => {
        const a = (i / 8) * Math.PI;
        return [Math.cos(a) * (wide / 2 + 0.08), high + Math.sin(a) * (wide / 2), -0.08];
      });
      k.near(trim).bars(arc, 0.18, 0.18);
      const fan = arc.map(([x, y]): V3 => [x, y, -0.04]);
      k.near(glass).facing([...fan], [0, 0, -1]);
    } else k.near(trim).box([0, high + 0.14, -0.1], [wide + 0.36, 0.28, 0.22]);
    for (const x of [-1, 1])
      k.fine(trim).box([(x * (wide + 0.12)) / 2, high / 2, -0.07], [0.12, high, 0.14], false);
    if (bars) {
      for (let i = 1; i < 4; i++) {
        const x = -wide / 2 + (i * wide) / 4;
        k.fine("lineDark").line(
          [
            [x, 0, -0.18],
            [x, high, -0.18],
          ],
          0.028,
        );
      }
      for (const y of [high * 0.28, high * 0.75])
        k.fine("lineDark").line(
          [
            [-wide / 2, y, -0.18],
            [wide / 2, y, -0.18],
          ],
          0.028,
        );
    } else {
      k.fine("white").box([0, high / 2, -0.07], [0.07, high, 0.04]);
      k.fine("white").box([0, high * 0.68, -0.07], [wide, 0.07, 0.04]);
    }
  });
}
/** The dark inside of a hall behind its gates: every face looks inwards, the walls outside hide their backs. */
export function darkness(
  kit: Kit,
  [x0, x1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  high: number,
  lamps: number,
): void {
  const s = kit.near("black");
  const wall = (a: V3, b: V3, out: V3): void =>
    s.facing([a, b, [b[0], high, b[2]], [a[0], high, a[2]]], out);
  wall([x0, 0, z1], [x1, 0, z1], [0, 0, -1]);
  wall([x0, 0, z0], [x0, 0, z1], [1, 0, 0]);
  wall([x1, 0, z0], [x1, 0, z1], [-1, 0, 0]);
  s.facing(
    [
      [x0, high, z0],
      [x1, high, z0],
      [x1, high, z1],
      [x0, high, z1],
    ],
    [0, -1, 0],
  );
  kit.near("concreteDark").flat(
    [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ],
    0.08,
  );
  for (let i = 0; i < lamps; i++) {
    const x = x0 + ((i + 0.5) / lamps) * (x1 - x0);
    kit.near("lampWhite").box([x, high - 0.08, (z0 + z1) / 2], [0.3, 0.08, (z1 - z0) * 0.5]);
  }
}
/** A cross with arms of equal length, standing in the plane across z; `deep` through it. */
export function crossMark(
  kit: Kit,
  level: Level,
  stuff: StuffName,
  [x, y, z]: V3,
  size: number,
  deep = 0.12,
): void {
  const s = kit[level](stuff);
  s.box([x, y, z], [size / 3, size, deep]);
  for (const side of [-1, 1]) s.box([x + (side * size) / 3, y, z], [size / 3, size / 3, deep]);
}
/** A blue lamp on a bracket or post: a glass drum between two caps. */
export function blueLamp(kit: Kit, [x, y, z]: V3, r = 0.22): void {
  kit.near("lampBlue").lathe(
    [x, y, z],
    [
      [0, r * 0.8],
      [r * 1.1, r],
      [r * 2.1, r * 0.7],
    ],
    10,
  );
  kit.near("steelDark").lathe(
    [x, y - 0.12, z],
    [
      [0, r * 0.4],
      [0.12, r * 0.95],
    ],
    10,
  );
  kit.near("steelDark").lathe(
    [x, y + r * 2.1, z],
    [
      [0, r * 0.95],
      [r * 0.7, r * 0.2],
      [r * 1.1, 0.02],
    ],
    10,
  );
  kit.far("lineLampBlue").lamp([x, y + r, z], r);
}
/** An ambulance: a white van with a stripe of green and red and crosses on its sides. */
export function ambulance(kit: Kit, spot: Spot): void {
  vehicle(kit, spot, "white", "van", "lampBlue");
  kit.at(spot.at, spot.yaw ?? 0, (k) => {
    for (const x of [-1, 1]) {
      k.near("orange").box([x * 1.005, 0.98, 0.25], [0.02, 0.22, 5]);
      k.fine("yellow").box([x * 1.012, 0.8, 0.25], [0.02, 0.12, 5]);
      k.near("green").box([x * 0.985, 1.72, 1], [0.03, 0.7, 0.22]);
      k.near("green").box([x * 0.985, 1.72, 1], [0.03, 0.22, 0.7]);
    }
    k.near("green").box([0, 1.7, 2.82], [0.7, 0.2, 0.04]);
    k.near("green").box([0, 1.7, 2.82], [0.2, 0.7, 0.04]);
    k.fine("orange").box([0, 0.95, -2.82], [1.9, 0.2, 0.03]);
  });
}
/** A round patch of plants with blooms, for front gardens. */
export function flowerbed(
  kit: Kit,
  [x, z]: readonly [number, number],
  r: number,
  bloom: StuffName,
): void {
  kit.near("earth").flat(circle(x, z, r, 14), 0.1);
  kit.near("stoneGrey").walls(circle(x, z, r + 0.08, 14), { from: 0, to: 0.16, top: false });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const q = r * 0.85 * Math.sqrt((i + 0.5) / 16);
    const [px, pz] = [x + Math.cos(a) * q, z + Math.sin(a) * q];
    kit.fine(i % 3 ? bloom : "white").box([px, 0.34, pz], [0.14, 0.12, 0.14]);
    kit.fine("hedge").box([px, 0.2, pz], [0.24, 0.22, 0.24], false);
  }
}
