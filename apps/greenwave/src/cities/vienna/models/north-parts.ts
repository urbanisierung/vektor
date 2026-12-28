/** What the models north of the Parliament share: figures, pediments, pinnacles, open spires, quadrigas. */
import type { Kit } from "@vektor/hudson/landmarks/model";
import { arch, type P2, type V3 } from "@vektor/shell/shape";

export type Stone =
  | "bronze"
  | "floodStone"
  | "floodStoneMid"
  | "floodStoneDim"
  | "floodCream"
  | "floodMarble"
  | "floodWhite"
  | "floodCopper"
  | "floodCopperDim"
  | "floodGold";

export const FACE_X: V3 = [1, 0, 0];
export const FACE_Y: V3 = [0, 1, 0];

/** Pointed arch's opening: `w` wide, from `foot` to `top`. */
export const pointed = (x: number, foot: number, w: number, top: number, steps = 4): P2[] =>
  arch(x, foot, w, Math.max(foot, top - w * 0.8), top, steps);

/** The i-th of n points round a circle of radius `r` about height `y`, in the plane at `z`. */
export const around = (r: number, y: number, z: number, i: number, n: number): V3 => {
  const a = (i / n) * Math.PI * 2;
  return [Math.cos(a) * r, y + Math.sin(a) * r, z];
};

export const disc = (x: number, y: number, r: number, n = 20): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** A standing figure as one reads it from the street, its foot at `at`. */
export function figure(
  kit: Kit,
  [x, y, z]: V3,
  high: number,
  stuff: Stone = "floodStone",
  sides = 5,
): void {
  const r = high * 0.17;
  kit.near(stuff).lathe(
    [x, y, z],
    [
      [0, r],
      [high * 0.42, r * 0.7],
      [high * 0.7, r * 1.05],
      [high * 0.82, r * 0.35],
      [high * 0.91, r * 0.55],
      [high, 0],
    ],
    sides,
  );
}

/** A row of figures on little plinths from a to b, both ends included. */
export function row(
  kit: Kit,
  a: V3,
  b: V3,
  count: number,
  high: number,
  stuff: Stone = "floodStone",
): void {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    kit.near("floodStoneMid").box([p[0], p[1] + 0.3, p[2]], [0.8, 0.6, 0.8], false);
    figure(kit, [p[0], p[1] + 0.6, p[2]], high * (i % 2 ? 0.9 : 1), stuff);
  }
}

/** A temple's gable over a front at `z`: dim field full of figures, bright raking cornices. */
export function pediment(
  kit: Kit,
  [x, y, z]: V3,
  wide: number,
  high: number,
  deep: number,
  people: number,
): void {
  const h = wide / 2;
  kit.both("floodStoneDim").plate(
    [
      [x - h, y],
      [x + h, y],
      [x, y + high],
    ],
    [],
    [0, 0, z + deep / 2],
    FACE_X,
    FACE_Y,
    deep,
  );
  const front = z - 0.2;
  kit.both("floodCream").bar([x - h - 0.4, y, front], [x, y + high, front], 0.9, 0.6, true);
  kit.both("floodCream").bar([x, y + high, front], [x + h + 0.4, y, front], 0.9, 0.6, true);
  kit.near("floodCream").box([x, y - 0.1, z + 0.1], [wide + 1, 0.6, 1]);
  for (let i = 0; i < people; i++) {
    const t = ((i + 0.5) / people) * 2 - 1;
    const tall = (high - 1) * (1 - Math.abs(t) * 0.82);
    figure(kit, [x + t * h * 0.82, y + 0.2, z - 0.15], tall, "floodMarble", 6);
  }
}

/** A Gothic pinnacle: square shaft, little gables, a spike. */
export function pinnacle(
  kit: Kit,
  at: V3,
  high: number,
  r: number,
  stuff: Stone = "floodStone",
): void {
  kit.near(stuff).lathe(
    at,
    [
      [0, r],
      [high * 0.46, r],
      [high * 0.52, r * 1.45],
      [high * 0.58, r * 0.75],
      [high * 0.93, r * 0.12],
      [high * 0.96, r * 0.4],
      [high, 0],
    ],
    4,
  );
}

/** Eight ribs that leave the sky between them, tied by rings, with crockets; from radius `r` at `at` up to a point. */
export function openSpire(
  kit: Kit,
  [x, y, z]: V3,
  high: number,
  r: number,
  stuff: Stone,
  rings = 5,
): void {
  const at = (i: number, t: number): V3 => {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const d = r * (1 - t) + 0.22 * t;
    return [x + Math.cos(a) * d, y + high * t, z + Math.sin(a) * d];
  };
  const rib = kit.both(stuff);
  const fine = kit.near(stuff);
  for (let i = 0; i < 8; i++) {
    rib.bar(at(i, 0), at(i, 1), 0.34, 0.34);
    for (let k = 0; k < rings; k++) {
      const t = k / (rings + 0.3);
      fine.bar(at(i, t), at(i + 1, t), 0.24, 0.3);
      // The tracery between two rings.
      fine.bar(at(i, t), at(i + 1, t + 0.55 / (rings + 0.3)), 0.12, 0.12);
      fine.bar(at(i + 1, t), at(i, t + 0.55 / (rings + 0.3)), 0.12, 0.12);
    }
    const count = Math.round(high / 2.4);
    for (let k = 1; k < count; k++) {
      const p = at(i, k / count);
      const out = 1 + 0.32 / Math.max(0.5, Math.hypot(p[0] - x, p[2] - z));
      fine.box([x + (p[0] - x) * out, p[1], z + (p[2] - z) * out], [0.34, 0.46, 0.34], false);
    }
  }
  // A faint core, so that it holds its shape at night.
  kit.near("floodStoneDim").lathe(
    [x, y, z],
    [
      [0, r * 0.45],
      [high, 0.1],
    ],
    8,
  );
  kit.far(stuff).lathe(
    [x, y, z],
    [
      [0, r * 0.7],
      [high, 0.15],
    ],
    4,
  );
}

/** Four horses abreast, the car and its driver, facing -z; bronze. */
export function quadriga(kit: Kit, [x, y, z]: V3, size: number): void {
  const bronze = kit.near("floodCopperDim");
  const bright = kit.near("floodCopper");
  const p = (dx: number, dy: number, dz: number): V3 => [
    x + dx * size,
    y + dy * size,
    z + dz * size,
  ];
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * 1.05;
    const s = i % 2 ? bright : bronze;
    s.bar(p(dx, 1.5, 0.6), p(dx, 1.75, -0.8), 0.55 * size, 0.75 * size, true);
    s.bar(p(dx, 1.8, -0.7), p(dx * 1.12, 2.8, -1.25), 0.3 * size, 0.45 * size, true);
    s.bar(p(dx * 1.12, 2.85, -1.2), p(dx * 1.14, 2.45, -1.75), 0.24 * size, 0.3 * size, true);
    s.bar(p(dx, 1.4, 0.55), p(dx, 0, 0.75), 0.18 * size);
    // One foreleg raised.
    s.bar(p(dx, 1.5, -0.7), p(dx, 0, -0.8), 0.18 * size);
    s.bar(p(dx, 1.5, -0.8), p(dx, 1.1, -1.6), 0.18 * size);
  }
  bronze.box(p(0, 1.2, 1.7), [2 * size, 1.1 * size, 1 * size]);
  figure(kit, p(0, 1.6, 1.7), 2.9 * size, "floodCopper", 6);
  bright.bar(p(0, 3.4, 1.7), p(1.3, 4.5, 1.4), 0.14 * size);
  kit.far("floodCopper").box(p(0, 1.6, 0.3), [4 * size, 2.6 * size, 2.6 * size]);
}
