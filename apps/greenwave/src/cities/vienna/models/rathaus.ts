/** Town hall (Friedrich von Schmidt, 1883), neo-Gothic: the 98 m tower with the iron Rathausmann, arcades, galleries. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { balustrade } from "../../paris/models/parts";
import { around, disc, FACE_X, FACE_Y, figure, openSpire, pinnacle, pointed } from "./north-parts";

/** The map's front of the house behind the tower, at z. */
const FRONT = 3.7;

/** A lit pointed window with frame and mullions on the tower face turned by `quarter`. */
function lancet(kit: Kit, quarter: number, x: number, foot: number, w: number, top: number): void {
  const yaw = (quarter * Math.PI) / 2;
  const glass = kit.near("warmWindow").place([0, 0, 0], yaw);
  const frame = kit.near("floodCream").place([0, 0, 0], yaw);
  const ring = pointed(x, foot, w, top, 5);
  glass.plate(ring, [], [0, 0, -4.27], FACE_X, FACE_Y, 0.1);
  for (let i = 1; i < ring.length; i++)
    frame.bar(
      [ring[i - 1]![0], ring[i - 1]![1], -4.45],
      [ring[i]![0], ring[i]![1], -4.45],
      0.3,
      0.3,
    );
  const spring = top - w * 0.8;
  frame.bar([x, foot, -4.4], [x, top - 0.3, -4.4], 0.16, 0.16);
  for (let y = foot; y < spring; y += 3.2)
    frame.bar([x - w / 2, y, -4.4], [x + w / 2, y, -4.4], 0.2, 0.2);
  // The gable over it.
  frame.bar([x - w * 0.7, spring, -4.55], [x, top + w * 0.8, -4.55], 0.22, 0.22);
  frame.bar([x, top + w * 0.8, -4.55], [x + w * 0.7, spring, -4.55], 0.22, 0.22);
  glass.place();
  frame.place();
}

function clock(kit: Kit, quarter: number, y: number): void {
  const yaw = (quarter * Math.PI) / 2;
  const face = kit.near("lampWarm").place([0, 0, 0], yaw);
  face.plate(disc(0, y, 1.9), [], [0, 0, -4.4], FACE_X, FACE_Y, 0.2);
  face.place();
  const dark = kit.near("black").place([0, 0, 0], yaw);
  dark.bar([0, y, -4.56], [0.2, y + 1.55, -4.56], 0.12, 0.05, true);
  dark.bar([0, y, -4.56], [-1, y - 0.55, -4.56], 0.18, 0.05, true);
  dark.place();
  const rim = kit.near("floodGold").place([0, 0, 0], yaw);
  const ring = disc(0, y, 2.1);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    rim.bar([p[0], p[1], -4.5], [q[0], q[1], -4.5], 0.28, 0.2);
  });
  rim.place();
}

/** A gallery round a square of half width `r`: ledge and posts. */
function gallery(kit: Kit, y: number, r: number): void {
  kit.both("floodCream").walls(rect(0, 0, r * 2 + 1.4, r * 2 + 1.4), {
    from: y - 0.6,
    to: y,
    bottom: true,
  });
  const e = r + 0.55;
  for (const s of [-1, 1]) {
    balustrade(kit, [-e, y, s * e], [e, y, s * e], "floodStone");
    balustrade(kit, [s * e, y, -e], [s * e, y, e], "floodStone");
  }
}

function tower(kit: Kit): void {
  const stone = kit.both("floodStone");
  stone.walls(rect(0, 0, 8.3, 8.3), { from: 0, to: 64 });
  for (const x of [-4.2, 4.2])
    for (const z of [-4.2, 4.2]) {
      kit.both("floodCream").walls(rect(x, z, 1.5, 1.5), { from: 0, to: 64 });
      for (const y of [22, 37, 48]) pinnacle(kit, [x * 1.14, y, z * 1.14], 5.5, 0.55, "floodCream");
      // The four turrets beside the octagon.
      kit.both("floodStone").walls(rect(x * 0.93, z * 0.93, 1.7, 1.7), { from: 64, to: 71 });
      kit.near("lampWarm").box([x * 0.93, 67.5, z * 0.93], [1.75, 3, 0.4]);
      pinnacle(kit, [x * 0.93, 71, z * 0.93], 9, 1.15, "floodCream");
      kit.far("floodStone").lathe(
        [x * 0.93, 71, z * 0.93],
        [
          [0, 1],
          [9, 0],
        ],
        4,
      );
    }
  // The portal.
  kit.near("black").plate(pointed(0, 0.1, 4.2, 9, 6), [], [0, 0, -4.25], FACE_X, FACE_Y, 0.1);
  const portal = pointed(0, 0.1, 4.8, 9.6, 6);
  for (let i = 1; i < portal.length; i++)
    kit
      .near("floodCream")
      .bar(
        [portal[i - 1]![0], portal[i - 1]![1], -4.6],
        [portal[i]![0], portal[i]![1], -4.6],
        0.7,
        0.7,
      );
  // The loggia: three arches on a balcony.
  gallery(kit, 14, 4.2);
  for (const q of [0, 1, 3]) {
    for (const x of [-2.2, 0, 2.2]) lancet(kit, q, x, 14.6, 1.6, 20.4);
    for (const x of [-1.6, 1.6]) lancet(kit, q, x, 39, 1.9, 45.4);
    // The belfry: tall open tracery, bright from inside.
    for (const x of [-1.65, 1.65]) lancet(kit, q, x, 49.5, 2.4, 58.4);
    clock(kit, q, 61.2);
  }
  // The great rose.
  kit.near("warmWindow").plate(disc(0, 30.5, 3.1, 28), [], [0, 0, -4.27], FACE_X, FACE_Y, 0.1);
  for (let i = 0; i < 24; i++) {
    for (const r of [1.3, 3.2, 3.7])
      kit
        .near("floodCream")
        .bar(around(r, 30.5, -4.45, i, 24), around(r, 30.5, -4.45, i + 1, 24), 0.24);
    if (i % 2)
      kit
        .near("floodCream")
        .bar(around(0.3, 30.5, -4.45, i, 24), around(3.2, 30.5, -4.45, i, 24), 0.14);
  }
  for (const y of [11.5, 26, 37, 48])
    kit.near("floodCream").walls(rect(0, 0, 9.3, 9.3), { from: y, to: y + 0.55, bottom: true });
  gallery(kit, 64, 4.3);
  // The octagon.
  stone.lathe(
    [0, 64, 0],
    [
      [0, 3.3],
      [11, 3.1],
      [11.3, 3.6],
      [12, 3.2],
    ],
    8,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const glass = kit.near("warmWindow").place([0, 0, 0], -a - Math.PI / 2);
    glass.plate(pointed(0, 65.5, 1.5, 73.5), [], [0, 0, -3.15], FACE_X, FACE_Y, 0.1);
    glass.place();
    const corner = Math.PI / 8;
    const d: V3 = [Math.cos(a + corner) * 3.45, 64, Math.sin(a + corner) * 3.45];
    kit.near("floodCream").bar(d, [d[0] * 0.96, 76, d[2] * 0.96], 0.4);
    pinnacle(kit, [d[0], 76, d[2]], 4.5, 0.45, "floodCream");
    kit.near("floodCream").bar([c * 3.3 + s, 73, s * 3.3 - c], [c * 3.1, 77.5, s * 3.1], 0.25);
    kit.near("floodCream").bar([c * 3.3 - s, 73, s * 3.3 + c], [c * 3.1, 77.5, s * 3.1], 0.25);
  }
  openSpire(kit, [0, 76, 0], 18.4, 3.1, "floodStone", 4);
  // The iron man with his lance and pennant.
  kit.both("floodStone").lathe(
    [0, 94, 0],
    [
      [0, 0.3],
      [0.6, 0.7],
      [0.8, 0.2],
    ],
    8,
  );
  figure(kit, [0, 94.7, 0], 3.3, "floodGold", 7);
  kit.far("floodGold").box([0, 96.3, 0], [0.8, 3.2, 0.8]);
  kit.both("floodGold").bar([0.8, 94.8, 0], [0.8, 100.4, 0], 0.14, 0.14, true);
  kit.near("floodGold").plate(
    [
      [0.8, 100.3],
      [2.5, 99.7],
      [0.8, 99.1],
    ],
    [],
    [0, 0, 0],
    FACE_X,
    FACE_Y,
    0.08,
  );
}

/** Pointed arches from x `from` to `to` in front of the house, lit behind. */
function arcade(
  kit: Kit,
  from: number,
  to: number,
  bays: number,
  [foot, high]: readonly [number, number],
): void {
  const bay = (to - from) / bays;
  const holes = Array.from({ length: bays }, (_, i) =>
    pointed(from + (i + 0.5) * bay, foot + 0.02, bay - 1, foot + high - 0.8),
  );
  kit
    .far("floodCream")
    .box([(from + to) / 2, foot + high / 2, FRONT - 1.2], [to - from, high, 0.7], false);
  kit.near("floodCream").plate(
    [
      [from, foot],
      [to, foot],
      [to, foot + high],
      [from, foot + high],
    ],
    holes,
    [0, 0, FRONT - 1.2],
    FACE_X,
    FACE_Y,
    0.7,
  );
  kit
    .near("warmWindow")
    .box([(from + to) / 2, foot + high / 2 - 0.3, FRONT - 0.35], [to - from, high - 0.8, 0.1]);
  for (let i = 0; i <= bays; i++)
    pinnacle(kit, [from + i * bay, foot + high - 2, FRONT - 1.75], 4.2, 0.32);
  kit
    .near("floodStone")
    .box([(from + to) / 2, foot + high + 0.2, FRONT - 1.2], [to - from, 0.5, 1.2]);
}

function lowerTower(kit: Kit, x: number): void {
  const z = 6.7;
  for (const [y, r] of [
    [37, 4],
    [45, 2.9],
    [49, 2.1],
  ] as const) {
    kit.near("floodCream").lathe(
      [x, y - 0.6, z],
      [
        [0, r * 0.8],
        [0.2, r + 0.55],
        [0.8, r + 0.55],
        [0.9, r * 0.8],
      ],
      8,
    );
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      pinnacle(kit, [x + Math.cos(a) * (r + 0.4), y, z + Math.sin(a) * (r + 0.4)], 3.4, 0.3);
    }
  }
  // Crockets up the helm, and its golden tip.
  for (let k = 0; k < 8; k++) {
    const y = 49.6 + k;
    const r = y < 52 ? 2 : 1.9 * (1 - (y - 52) / 6) + 0.2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      kit
        .near("floodStone")
        .box([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [0.34, 0.5, 0.34], false);
    }
  }
  kit.both("floodGold").lathe(
    [x, 57.8, z],
    [
      [0, 0.12],
      [0.5, 0.4],
      [0.9, 0.08],
      [2.2, 0],
    ],
    6,
  );
  for (const y of [30, 40]) {
    kit.near("warmWindow").box([x, y + 1.6, y < 37 ? 2.55 : z - 3.05], [1.2, 3.2, 0.1]);
  }
}

export const rathaus: Model = {
  id: "rathaus",
  marks: [2],
  at: [463.6, 25, -857],
  bearing: 100.9,
  far: 1000,
  build(kit) {
    tower(kit);
    for (const x of [-39.3, -20.4, 20.4, 39.3]) lowerTower(kit, x);
    for (const side of [-1, 1]) {
      // Between the towers: arcade on the terrace, loggia above.
      const span = (a: number, b: number): [number, number] => (side > 0 ? [a, b] : [-b, -a]);
      arcade(kit, ...span(5, 17.4), 3, [1.8, 8]);
      arcade(kit, ...span(23.4, 36.3), 3, [1.8, 8]);
      arcade(kit, ...span(5, 17.4), 4, [14, 8.6]);
      arcade(kit, ...span(23.4, 36.3), 4, [14, 8.6]);
      // The gallery along the eaves.
      for (const [a, b, z] of [
        [5, 43, FRONT - 0.5],
        [43.5, 75, 7.9],
      ] as const) {
        const [from, to] = span(a, b);
        balustrade(kit, [from, 37, z], [to, 37, z], "floodStone");
        kit.near("floodCream").box([(from + to) / 2, 36.6, z], [to - from, 0.7, 0.9]);
        kit.far("floodCream").box([(from + to) / 2, 37, z], [to - from, 1.6, 0.9], false);
        const count = Math.round((b - a) / 4.2);
        for (let i = 0; i <= count; i++) {
          const x = from + ((to - from) * i) / count;
          pinnacle(kit, [x, 37, z], i % 2 ? 3.4 : 5.2, 0.42, "floodCream");
          if (i % 2) figure(kit, [x, 33, z - 0.35], 2.4, "floodStoneMid");
        }
      }
    }
  },
};
