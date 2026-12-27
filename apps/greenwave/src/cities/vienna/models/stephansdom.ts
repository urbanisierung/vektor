/** St. Stephen's (south tower, 1433, 136 m) with its gilded tip, and the zigzag of glazed tiles on the great roof. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { FACE_X, FACE_Y, openSpire, pointed, type Stone } from "./north-parts";

/** A pinnacle that is still there far away. */
function spike(kit: Kit, at: V3, high: number, r: number, stuff: Stone = "floodStone"): void {
  kit.near(stuff).lathe(
    at,
    [
      [0, r],
      [high * 0.45, r * 0.9],
      [high * 0.5, r * 1.35],
      [high * 0.56, r * 0.7],
      [high, 0],
    ],
    4,
  );
  kit.far(stuff).lathe(
    at,
    [
      [0, r],
      [high, 0],
    ],
    3,
  );
}

/** A tall pointed gable with tracery on the face turned by `q`, `away` from the middle. */
function gable(kit: Kit, q: number, away: number, y: number, w: number, high: number): void {
  const yaw = (q * Math.PI) / 2;
  const h = w / 2;
  for (const level of ["near", "far"] as const) {
    const field = kit[level]("floodStoneDim").place([0, 0, 0], yaw);
    field.plate(
      [
        [-h, y],
        [h, y],
        [0, y + high],
      ],
      [],
      [0, 0, -away],
      FACE_X,
      FACE_Y,
      0.3,
    );
    field.place();
  }
  const rim = kit.near("floodCream").place([0, 0, 0], yaw);
  const z = -away - 0.25;
  rim.bar([-h - 0.2, y, z], [0, y + high, z], 0.45, 0.4);
  rim.bar([0, y + high, z], [h + 0.2, y, z], 0.45, 0.4);
  rim.bar([0, y, z], [0, y + high * 0.62, z], 0.2, 0.2);
  rim.bar([-h * 0.5, y, z], [0, y + high * 0.45, z], 0.2, 0.2);
  rim.bar([0, y + high * 0.45, z], [h * 0.5, y, z], 0.2, 0.2);
  // Crockets climbing it, a finial on top.
  for (let k = 1; k < 6; k++)
    for (const s of [-1, 1])
      rim.box([s * h * (1 - k / 6) * 1.12, y + (high * k) / 6, z], [0.35, 0.55, 0.35], false);
  rim.bar([0, y + high, z], [0, y + high + 2.4, z], 0.25, 0.25, true);
  rim.place();
}

/** One storey: the shaft, its buttresses, windows, gables and the pinnacles that hide the next setback. */
function stage(
  kit: Kit,
  [from, to]: readonly [number, number],
  half: number,
  window: number,
): void {
  kit.both("floodStone").walls(rect(0, 0, half * 2, half * 2), { from, to });
  kit.near("floodCream").walls(rect(0, 0, half * 2 + 0.9, half * 2 + 0.9), {
    from: to - 0.6,
    to,
    bottom: true,
  });
  const tall = to - from;
  for (const q of [0, 1, 2, 3]) {
    const yaw = (q * Math.PI) / 2;
    const glass = kit.near(window > 3 ? "warmWindow" : "black").place([0, 0, 0], yaw);
    const frame = kit.near("floodStoneMid").place([0, 0, 0], yaw);
    for (const x of [-half * 0.36, half * 0.36]) {
      const ring = pointed(x, from + 1.5, window / 2, to - 3);
      glass.plate(ring, [], [0, 0, -half - 0.05], FACE_X, FACE_Y, 0.1);
      for (let i = 1; i < ring.length; i++)
        frame.bar(
          [ring[i - 1]![0], ring[i - 1]![1], -half - 0.3],
          [ring[i]![0], ring[i]![1], -half - 0.3],
          0.4,
          0.4,
        );
    }
    // Ribs of blind tracery.
    for (const x of [-half * 0.72, 0, half * 0.72])
      frame.bar([x, from, -half - 0.2], [x, to - 0.5, -half - 0.2], 0.35, 0.35);
    glass.place();
    frame.place();
    gable(kit, q, half + 0.5, to - 4, half * 1.15, tall * 0.62 + 2);
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const c = half + 0.1;
      // Two buttresses at each corner.
      for (const [x, z] of [
        [sx * c, sz * (c - 1.7)],
        [sx * (c - 1.7), sz * c],
      ] as const) {
        kit.near("floodCream").walls(rect(x, z, 1.2, 1.2), { from, to: to - 1 });
        spike(kit, [x, to - 1, z], tall * 0.55 + 2, 0.75, "floodCream");
        spike(kit, [x * 1.06, from + tall * 0.45, z * 1.06], tall * 0.34, 0.5);
      }
      spike(kit, [sx * c, to, sz * c], tall * 0.72 + 2, 0.95);
    }
}

function tower(kit: Kit): void {
  stage(kit, [0, 31], 9.1, 4.6);
  stage(kit, [31, 46], 7.6, 3.6);
  stage(kit, [46, 61], 6.1, 3.2);
  stage(kit, [61, 75], 4.7, 2.6);
  // The octagon, its windows and its crown of gables and pinnacles.
  kit.both("floodStone").lathe(
    [0, 75, 0],
    [
      [0, 4.6],
      [19, 3.5],
    ],
    8,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const glass = kit.near("warmWindow").place([0, 0, 0], -a - Math.PI / 2);
    glass.bar([0, 78, -3.95], [0, 89, -3.45], 1.3, 0.1, true);
    glass.place();
    kit.near("floodCream").bar([c * 4.3, 87, s * 4.3], [c * 3, 99, s * 3], 0.3);
    kit.near("floodCream").bar([c * 3.9 - s * 1.4, 88, s * 3.9 + c * 1.4], [c * 3, 99, s * 3], 0.3);
    kit.near("floodCream").bar([c * 3.9 + s * 1.4, 88, s * 3.9 - c * 1.4], [c * 3, 99, s * 3], 0.3);
    const d = a + Math.PI / 8;
    spike(kit, [Math.cos(d) * 4.3, 86, Math.sin(d) * 4.3], 15, 0.6, "floodCream");
    spike(kit, [Math.cos(d) * 4.9, 75, Math.sin(d) * 4.9], 13, 0.6);
  }
  openSpire(kit, [0, 94, 0], 38, 3.5, "floodStone", 7);
  // A second wreath of small gables round the foot of the spire.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    spike(kit, [Math.cos(a) * 2.7, 104, Math.sin(a) * 2.7], 7, 0.35);
  }
  const gold = kit.both("floodGold");
  gold.lathe(
    [0, 131, 0],
    [
      [0, 0.25],
      [0.8, 0.8],
      [1.6, 0.2],
      [3.5, 0.14],
    ],
    8,
  );
  // The double eagle.
  gold.plate(
    [
      [-1.5, 135.6],
      [-0.9, 134.3],
      [-0.2, 134.5],
      [0, 133.8],
      [0.2, 134.5],
      [0.9, 134.3],
      [1.5, 135.6],
      [0.45, 135.1],
      [0.5, 136],
      [0, 135.5],
      [-0.5, 136],
      [-0.45, 135.1],
    ],
    [],
    [0, 0, 0],
    FACE_X,
    FACE_Y,
    0.2,
  );
}

/** Chevrons of coloured tiles just over both slopes; the ridge runs along z at 60 m, the eaves lie at 22 m. */
function tiles(kit: Kit): void {
  const [ridge, half, high, rise, low] = [-23.9, 18.15, 59.7, 38, 36.5];
  const [from, to, step] = [-11, 43.4, 3.2];
  const colours = [
    "floodCream",
    "floodCopperDim",
    "black",
    "floodGold",
    "floodCream",
    "black",
  ] as const;
  const out = Math.hypot(rise, half);
  for (const side of [-1, 1]) {
    const at = (y: number, z: number): V3 => {
      const h = Math.min(y, high);
      const x = ridge + side * ((half * (high - h)) / rise + (0.3 * rise) / out);
      return [x, h + (0.3 * half) / out, z];
    };
    const count = Math.ceil((to - from) / step);
    colours.forEach((colour, k) => {
      const shape = kit.both(colour);
      for (let i = 0; i < count; i++) {
        const [a, b] = [from + i * step, Math.min(to, from + (i + 1) * step)];
        const base = low + k * 3.4;
        const [p, q] = i % 2 ? [base + 3.4, base] : [base, base + 3.4];
        shape.facing([at(p, a), at(q, b), at(q + 3.4, b), at(p + 3.4, a)], [side * rise, half, 0]);
      }
    });
  }
}

export const stephansdom: Model = {
  id: "stephansdom",
  marks: [4],
  at: [1562, 16.1, -584.2],
  bearing: 125,
  far: 1500,
  build(kit) {
    tower(kit);
    tiles(kit);
  },
};
