/**
 * St Charles's Church, 1737: the oval dome of green copper on its high drum, 70 m, the two columns of 47 m with their winding
 * reliefs, and the portico of six columns. The nave and the towers beside it are the map's.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { columns, group, opening } from "../../paris/models/parts";

/** The oval of the drum: wider from front to back. `r` across, two metres more along. */
const oval = (r: number, n = 24): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * (r + 1.8)];
  });
/** A point on it at `a` radians from the front, so far out, and the way along the wall there. */
function on(a: number, r: number, y: number): { p: V3; u: V3 } {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const long = Math.hypot(c * r, s * (r + 1.8));
  return { p: [s * r, y, -c * (r + 1.8)], u: [(c * r) / long, 0, (s * (r + 1.8)) / long] };
}

/** How wide the dome is at its heights. */
const DOME: readonly P2[] = [
  [43.5, 11.9],
  [46.5, 12],
  [50, 11.3],
  [53.5, 9.6],
  [56.5, 7.2],
  [58.5, 4.8],
  [59.5, 3.6],
];

function dome(kit: Kit): void {
  const pale = kit.near("floodCream");
  const gold = kit.near("floodGold");
  kit.near("floodStoneMid").walls(oval(13.6), { from: 0, to: 24 });
  pale.walls(oval(14.2), { from: 23.4, to: 24.2, bottom: true });
  kit.near("floodStone").walls(oval(12.2), { from: 24, to: 38 });
  pale.walls(oval(13.4), { from: 37.4, to: 39, bottom: true });
  kit.near("floodStoneMid").walls(oval(12.3), { from: 39, to: 42.6 });
  pale.walls(oval(12.9), { from: 42.6, to: 43.5, bottom: true });
  gold.walls(oval(12.95), { from: 42.9, to: 43.1, top: false });
  // Twelve bays: tall lit windows, pairs of columns between them, figures and oval windows above.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const { p, u } = on(a, 12.25, 0);
    const out: V3 = [u[2], 0, -u[0]];
    const at = (deep: number): V3 => [p[0] + out[0] * deep, 0, p[2] + out[2] * deep];
    kit.near("warmWindow").plate(opening(0, 26.5, 2.5, 35.5), [], at(0.08), u, [0, 1, 0], 0.06);
    pale.bars(
      opening(0, 26.5, 3, 35.8).map(([x, y]): V3 => {
        const q = at(0.15);
        return [q[0] + u[0] * x, y, q[2] + u[2] * x];
      }),
      0.3,
    );
    const eye = Array.from({ length: 10 }, (_, k): P2 => {
      const t = (k / 10) * Math.PI * 2;
      return [Math.cos(t) * 0.75, 40.8 + Math.sin(t) * 1.05];
    });
    kit.near("lampWarm").plate(eye, [], at(0.12), u, [0, 1, 0], 0.06);
    for (const turn of [0.19, 0.33]) {
      const q = on(a + turn, 12.75, 24.2).p;
      columns(kit, [q], 13.2, 0.45, "floodCream", 8);
    }
    group(kit, on(a + Math.PI / 12, 12.8, 39).p, [1, 3, 0.8], 1, "floodStone");
  }
  const copper = kit.near("floodCopperMid");
  for (let i = 1; i < DOME.length; i++) {
    const [[y0, r0], [y1, r1]] = [DOME[i - 1]!, DOME[i]!];
    copper.walls(oval(r0), { from: y0, to: y1, into: oval(r1), top: i === DOME.length - 1 });
  }
  // From far away: the drum and the dome with half the corners.
  kit.far("floodStone").walls(oval(12.6, 12), { from: 0, to: 43.5 });
  for (const [from, to] of [
    [0, 2],
    [2, 4],
    [4, 6],
  ] as const) {
    const [[y0, r0], [y1, r1]] = [DOME[from]!, DOME[to]!];
    kit
      .far("floodCopperMid")
      .walls(oval(r0, 12), { from: y0, to: y1, into: oval(r1, 12), top: to === 6 });
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    kit.near("floodCopper").bars(
      DOME.map(([y, r]) => on(a, r + 0.05, y).p),
      0.45,
    );
    // Oval windows with gilded frames low in the fields between the ribs.
    if (i % 3 === 0) continue;
    const { p, u } = on(a + Math.PI / 12, 12.1, 47.5);
    const ring = Array.from({ length: 11 }, (_, k): V3 => {
      const t = (k / 10) * Math.PI * 2;
      return [p[0] + u[0] * Math.cos(t), p[1] + Math.sin(t) * 1.4, p[2] + u[2] * Math.cos(t)];
    });
    gold.bars(ring, 0.22);
    kit.near("warmWindow").face(ring.slice(1).toReversed());
  }
  // The lantern with its tall openings, its own cupola, ball and cross.
  pale.walls(oval(4.2, 16), { from: 59.5, to: 60.3, bottom: true });
  kit.near("lampWarm").walls(oval(2, 8), { from: 60.3, to: 65 });
  columns(
    kit,
    oval(3, 8).map(([x, z]): V3 => [x, 60.3, z]),
    4.6,
    0.4,
    "floodCream",
    7,
  );
  pale.walls(oval(3.6, 16), { from: 64.9, to: 65.6, bottom: true });
  kit.both("floodCopperMid").lathe(
    [0, 65.6, 0],
    [
      [0, 3.2],
      [1, 2.7],
      [1.9, 1.5],
      [2.5, 0.6],
      [3.2, 0.4],
    ],
    12,
  );
  gold.lathe(
    [0, 68.7, 0],
    [
      [0, 0],
      [0.3, 0.55],
      [0.8, 0.55],
      [1.1, 0],
    ],
    8,
  );
  gold.box([0, 70.8, 0], [0.18, 2, 0.18]);
  gold.box([0, 71.1, 0], [1.1, 0.18, 0.18]);
  kit.far("floodCream").walls(oval(3.2, 8), { from: 59.5, to: 65.6 });
}

/** One of the two columns: a plinth, the shaft with its relief winding up, a gallery, a little temple and eagles. */
function column(kit: Kit, x: number, z: number): void {
  const pale = kit.near("floodCream");
  const gold = kit.near("floodGold");
  kit.both("floodStone").walls(rect(x, z, 6.4, 4.6), { from: -1, to: 6.5 });
  pale.walls(rect(x, z, 6.9, 5.1), { from: 6.5, to: 7.2, bottom: true });
  kit.near("floodStoneMid").walls(rect(x, z, 4.2, 4.2), { from: 7.2, to: 8.4 });
  kit.both("floodStoneMid").lathe(
    [x, 8.4, z],
    [
      [0, 2.1],
      [0.8, 1.75],
      [32, 1.55],
      [33, 2.1],
    ],
    14,
  );
  // The relief: a broad band that climbs around, its figures as light bumps on it.
  const turns = 6;
  const path = Array.from({ length: turns * 14 + 1 }, (_, i): V3 => {
    const a = (i / 14) * Math.PI * 2 * Math.sign(x);
    const y = 9.6 + (i / (turns * 14)) * 30;
    return [x + Math.cos(a) * 1.82, y, z + Math.sin(a) * 1.82];
  });
  pale.bars(path, 0.45, 2.1);
  path.forEach((p, i) => {
    if (i % 2) return;
    const [dx, dz] = [p[0] - x, p[2] - z];
    kit
      .near("floodStone")
      .box([x + dx * 1.16, p[1] + ((i % 4) / 4) * 0.5, z + dz * 1.16], [0.42, 1.1, 0.42]);
  });
  pale.walls(rect(x, z, 4.7, 4.7), { from: 41.4, to: 42.4, bottom: true });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    // Eagles with spread wings at the corners.
    const e: V3 = [x + sx * 2.1, 42.4, z + sz * 2.1];
    gold.lathe(
      e,
      [
        [0, 0.3],
        [0.6, 0.45],
        [1.2, 0.2],
        [1.5, 0.25],
        [1.75, 0],
      ],
      6,
    );
    for (const side of [-1, 1]) {
      const wing: V3[] = [
        [e[0], e[1] + 0.5, e[2]],
        [e[0] + side * sz * 1.2, e[1] + 1.7, e[2] - side * sx * 1.2],
        [e[0] + side * sz * 0.3, e[1] + 1.2, e[2] - side * sx * 0.3],
      ];
      gold.face(wing);
      gold.face(wing.toReversed());
    }
  }
  columns(
    kit,
    Array.from({ length: 8 }, (_, i): V3 => {
      const a = (i / 8) * Math.PI * 2;
      return [x + Math.cos(a) * 1.3, 42.4, z + Math.sin(a) * 1.3];
    }),
    3,
    0.2,
    "floodCream",
    6,
  );
  kit.near("lampWarm").lathe(
    [x, 42.4, z],
    [
      [0, 0.7],
      [3, 0.7],
    ],
    8,
  );
  pale.walls(rect(x, z, 3.3, 3.3), { from: 45.4, to: 45.9, bottom: true });
  kit.both("floodCopperMid").lathe(
    [x, 45.9, z],
    [
      [0, 1.6],
      [0.7, 1.35],
      [1.3, 0.7],
      [1.8, 0.2],
    ],
    12,
  );
  gold.lathe(
    [x, 47.7, z],
    [
      [0, 0.15],
      [0.35, 0.4],
      [0.7, 0.15],
      [1.6, 0.08],
    ],
    6,
  );
}

/** Steps, six columns, the pediment and the figures on it. */
function portico(kit: Kit): void {
  const pale = kit.near("floodCream");
  for (let k = 0; k < 5; k++)
    kit
      .near(k % 2 ? "floodStone" : "floodStoneMid")
      .box([0, 0.2 + k * 0.2 - 0.3, -35.6 + k * 0.3], [21 - k * 0.3, 0.4 + k * 0.4, 1.2]);
  columns(
    kit,
    [-8.8, -5.5, -2.2, 2.2, 5.5, 8.8].map((x): V3 => [x, 1.6, -33.4]),
    13.6,
    0.75,
    "floodCream",
    12,
  );
  kit
    .near("warmWindow")
    .plate(opening(0, 1.5, 3, 8), [], [0, 0, -32.45], [1, 0, 0], [0, 1, 0], 0.08);
  kit.both("floodStone").walls(rect(0, -33.4, 19.6, 2), { from: 15.2, to: 17.6, bottom: true });
  pale.walls(rect(0, -33.5, 20.6, 2.6), { from: 17.6, to: 18.3, bottom: true });
  kit.both("floodStoneMid").plate(
    [
      [-10.3, 18.3],
      [10.3, 18.3],
      [0, 23.8],
    ],
    [],
    [0, 0, -33.4],
    [1, 0, 0],
    [0, 1, 0],
    1.4,
  );
  for (const side of [-1, 1])
    pale.bar([side * 10.4, 18.4, -33.9], [0, 23.9, -33.9], 0.8, 0.55, true);
  for (let i = -5; i <= 5; i++)
    group(kit, [i * 1.25, 18.3, -34.2], [0.9, 3.6 - Math.abs(i) * 0.48, 0.3], 1, "floodCream");
  for (const [x, y] of [
    [-10, 18.4],
    [0, 23.8],
    [10, 18.4],
  ] as const)
    group(kit, [x, y, -33.6], [1.3, 3.2, 0.7], 1, "floodStone");
}

export const karlskirche: Model = {
  id: "karlskirche",
  marks: [7],
  at: [1475.2, 16.9, 524.9],
  bearing: 333,
  far: 700,
  build(kit) {
    dome(kit);
    for (const x of [-17.8, 17.8]) column(kit, x, -25.3);
    portico(kit);
  },
};
