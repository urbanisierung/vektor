/**
 * At the airports: the TWA Flight Center of 1962 at Kennedy, four shells of white concrete like a bird with its wings spread;
 * Kennedy's control tower and the cabs on top of those of LaGuardia and Newark, whose stems the map has; and the trestles that carry
 * the approach lights out over the water.
 */
import type { Kit, Model } from "./kit/model";
import { circle, type P2, type V3 } from "./kit/shape";

/** A point of a shell: u from the middle outwards, v from edge to edge (-1..1). */
type Shell = (u: number, v: number) => V3;

const wing =
  (s: number): Shell =>
  (u, v) => {
    const x = 1.5 + u * 52;
    const half = Math.max(0.5, Math.min(2 + 0.95 * x, 29 * (1 - u ** 3)));
    const y =
      14 + 10 * u ** 2.5 + 4 * (1 - v * v) - 5.5 * Math.max(0, Math.sin(Math.PI * u * 1.1)) * v * v;
    return [s * x, y, -8 + 30 * u ** 1.7 + v * half];
  };
const nose: Shell = (u, v) => {
  const z = -12 - u * 36;
  const half = z > -33 ? (-z - 10) / 0.95 - 1.2 : 23 - (-33 - z) * 0.95;
  return [v * half, 19 - 12 * u + 8 * u ** 3 - 4.5 * v * v, z];
};
const tail: Shell = (u, v) => {
  const z = -4 + u * 21;
  return [v * ((z + 6) / 0.95 - 1.2), 19 - 6 * u - 4.5 * v * v, z];
};

const steps = (n: number, from = 0, to = 1): number[] =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** A shell: its two faces and its rim. `turned` for those whose rows run the other way round. */
function shell(kit: Kit, at: Shell, turned: boolean): void {
  for (const level of ["near", "far"] as const) {
    const [n, m] = level === "near" ? [14, 10] : [5, 2];
    const vs = steps(m, -1, 1);
    const top = steps(n).map((u) => (turned ? vs.toReversed() : vs).map((v) => at(u, v)));
    kit[level]("white").grid(top);
    if (level === "far") continue;
    kit
      .near("concrete")
      .grid(top.map((row) => row.toReversed().map(([x, y, z]): V3 => [x, y - 0.9, z])));
    const rim = [
      ...steps(n).map((u) => at(u, -1)),
      ...vs.slice(1).map((v) => at(1, v)),
      ...steps(n)
        .toReversed()
        .slice(1)
        .map((u) => at(u, 1)),
    ];
    kit.near("white").bars(
      rim.map(([x, y, z]): V3 => [x, y - 0.4, z]),
      0.8,
      1.1,
    );
  }
}

/** Glass from the ground up to under an edge of a shell, stood a little inwards. */
function curtain(kit: Kit, edge: readonly V3[]): void {
  const inner = edge.map(([x, y, z]): V3 => [x * 0.93, Math.max(y - 1.2, 0.5), (z + 6) * 0.9 - 6]);
  for (let i = 1; i < inner.length; i++) {
    const [a, b] = [inner[i - 1]!, inner[i]!];
    const out: V3 = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2 + 6];
    for (const level of ["near", "far"] as const)
      kit[level]("warmWindow").facing([[a[0], -1, a[2]], [b[0], -1, b[2]], b, a], out);
    kit.near("lineWhite").line([[a[0], -0.5, a[2]], a], 0.12);
  }
  kit.near("lineWhite").line(
    inner.map(([x, y, z]): V3 => [x, y * 0.5, z]),
    0.1,
  );
}

const twa: Model = {
  id: "twa",
  marks: [54],
  at: [16212, 3.3, 9354],
  bearing: 85,
  build(kit) {
    for (const s of [-1, 1]) {
      shell(kit, wing(s), s < 0);
      const at = wing(s);
      for (const v of [-1, 1])
        curtain(
          kit,
          steps(8, 0.04, 0.96).map((u) => at(u, v)),
        );
      // The piers that carry the shells.
      for (const [foot, head, wide] of [
        [[s * 19, -3, -31], at(0.42, -1), 5],
        [[s * 22, -3, 17], at(0.42, 1), 4],
      ] as [V3, V3, number][]) {
        for (const level of ["near", "far"] as const)
          kit[level]("white").walls(circle(foot[0], foot[2], wide / 3, 6), {
            from: -3,
            to: head[1] - 0.8,
            into: circle(head[0], head[2], wide / 2, 6),
          });
      }
    }
    shell(kit, nose, false);
    shell(kit, tail, true);
    curtain(
      kit,
      steps(6, -1, 1).map((v) => nose(1, v)),
    );
    curtain(
      kit,
      steps(6, -1, 1).map((v) => tail(1, v)),
    );
    // Skylights along the seams, and the band of glass over the door.
    kit.both("glass").walls(circle(0, -8, 4.5, 12), { from: 14, to: 17.6 });
    for (const s of [-1, 1])
      for (const [z0, dz] of [
        [-9, -1],
        [-7, 1],
      ] as const)
        kit.near("glass").bar([0, 17.2, z0], [s * 21, 11.5, z0 + dz * 21], 2.6, 0.4);
    // The low wings to both sides.
    for (const side of [
      [
        [36, -23],
        [48, -37],
        [65, -16],
        [74, 4],
        [74, 30],
        [71, 37],
        [51, 23],
        [37, 17],
      ],
      [
        [-47, -18],
        [-62, -6],
        [-73, 7],
        [-79, 21],
        [-80, 35],
        [-77, 36],
        [-57, 23],
        [-44, 17],
      ],
    ] as P2[][]) {
      kit.both("concrete").walls(side, { from: -3, to: 5.2, top: false });
      kit.near("warmWindow").walls(side, { from: 2, to: 3.8, top: false });
      kit.both("white").walls(side, { from: 5.2, to: 6.4, bottom: true });
    }
    kit.near("concrete").walls(circle(0, -8, 16, 16), { from: -3, to: 0.3 });
  },
};

/** The glass cab of a tower from `from` upwards, `r` wide, with its roof, antennas and red lamp. */
function cab(kit: Kit, x: number, z: number, from: number, r: number, squash = 1): void {
  const ring = (rr: number, n = 8): P2[] =>
    circle(0, 0, rr, n, Math.PI / 8).map(([a, b]): P2 => [x + a, z + b * squash]);
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 12 : 6;
    kit[level]("floodStoneDim").walls(ring(r * 0.65, n), {
      from: from - 4,
      to: from,
      into: ring(r, n),
      bottom: true,
      top: false,
    });
    kit[level]("concrete").walls(ring(r + 0.6, n), { from, to: from + 1, bottom: true });
    kit[level]("warmWindow").walls(ring(r - 1.2, n), {
      from: from + 1,
      to: from + 5,
      into: ring(r, n),
      top: false,
    });
    kit[level]("steelWhite").walls(ring(r + 0.5, n), {
      from: from + 5,
      to: from + 6.2,
      bottom: true,
    });
  }
  ring(r - 0.6, 12).forEach((p) =>
    kit.near("lineDark").line(
      [
        [p[0], from + 6.2, p[1]],
        [p[0], from + 7.4, p[1]],
      ],
      0.06,
    ),
  );
  kit.near("steelWhite").walls(ring(r * 0.35), { from: from + 6.2, to: from + 8 });
  kit.both("steelDark").bar([x, from + 8, z], [x, from + 14, z], 0.4);
  kit.both("lineLampRed").lamp([x, from + 14.3, z], 0.5);
}

const jfkTower: Model = {
  id: "jfk-tower",
  at: [15600, 4, 9390],
  far: 2500,
  build(kit) {
    kit.both("concrete").walls(circle(0, 0, 13, 8, Math.PI / 8), { from: -3, to: 7 });
    for (const level of ["near", "far"] as const)
      kit[level]("floodStoneDim").lathe(
        [0, 0, 0],
        [
          [7, 6.4],
          [30, 4.9],
          [60, 4.2],
          [78, 4.6],
        ],
        level === "near" ? 16 : 6,
      );
    // The deck for watching the apron, under the cab.
    kit.both("concrete").walls(circle(0, 0, 8.2, 12), { from: 71, to: 72, bottom: true });
    kit.both("warmWindow").walls(circle(0, 0, 6.6, 12), { from: 72, to: 75, top: false });
    kit.both("steelWhite").walls(circle(0, 0, 8, 12), { from: 75, to: 76, bottom: true });
    cab(kit, 0, 0, 82, 8.5);
    kit.solid([0, 0, 0], [0, 78, 0], 10);
    kit.solid([0, 78, 0], [0, 96, 0], 18);
  },
};

/** The map has LaGuardia's oval tower to 68 m; this is its cab. */
const lgaTower: Model = {
  id: "lga-tower",
  at: [8128, 2.8, -4815],
  build(kit) {
    cab(kit, 0, 0, 68.2, 11, 0.8);
    kit.solid([0, 68, 0], [0, 82, 0], 20, 17);
  },
};

/** The map has Newark's tower as a block of 62 m; the stem rises out of it. */
const ewrTower: Model = {
  id: "ewr-tower",
  at: [-17947, 2.5, 4155],
  build(kit) {
    for (const level of ["near", "far"] as const)
      kit[level]("floodStoneDim").lathe(
        [0, 0, 0],
        [
          [55, 6],
          [84, 4.6],
        ],
        level === "near" ? 16 : 6,
      );
    cab(kit, 0, 0, 85, 9);
    kit.solid([0, 62, 0], [0, 99, 0], 16);
  },
};

interface Pier {
  id: string;
  /** The runway's end and the way out from it. */
  end: P2;
  out: P2;
  /** Metres from the end at which the trestle begins and ends. */
  from: number;
  to: number;
}
const PIERS: readonly Pier[] = [
  { id: "lga-approach-22", end: [8378, -6156], out: [0.531, -0.847], from: 60, to: 720 },
  { id: "lga-approach-13", end: [7717, -5808], out: [-0.847, -0.532], from: 60, to: 720 },
  { id: "lga-approach-31", end: [9523, -4673], out: [0.847, 0.532], from: 160, to: 760 },
  { id: "jfk-approach-4", end: [16842, 11612], out: [-0.511, 0.86], from: 240, to: 820 },
  { id: "jfk-approach-31", end: [16721, 11327], out: [0.859, 0.512], from: 420, to: 820 },
];

/** A walk on trestles out from the runway, a bar of lamps across it every 30 m, orange and white by turns. */
function approach(p: Pier): Model {
  const long = p.to - p.from;
  return {
    id: p.id,
    at: [p.end[0] + p.out[0] * (p.from + long / 2), 0, p.end[1] + p.out[1] * (p.from + long / 2)],
    // The front looks out to sea.
    bearing: (Math.atan2(p.out[0], -p.out[1]) * 180) / Math.PI,
    far: 1500,
    build(kit) {
      const n = Math.round(long / 30);
      const step = long / n;
      for (let i = 0; i <= n; i++) {
        const z = long / 2 - i * step;
        const paint = i % 2 ? "steelWhite" : "steelOrange";
        for (const s of [-1, 1]) {
          kit.near(paint).bar([s * 3.2, -3, z], [s * 1.2, 5, z], 0.6);
          if (i % 2 === 0) kit.far("steelOrange").bar([s * 2.4, -3, z], [s * 1.2, 5, z], 0.9, 0.9);
        }
        kit.near(paint).bar([-7.5, 5.3, z], [7.5, 5.3, z], 0.4, 0.4);
        if (i < n) kit.near(paint).bar([0, 5, z], [0, 5, z - step], 2.4, 0.4);
        if (i < n)
          kit.near("lineDark").line(
            [
              [-1.2, 4.8, z],
              [2.6, 0.8, z - step],
            ],
            0.08,
          );
        for (const x of [-7, -3.5, 0, 3.5, 7])
          kit.both("lineLamp").lamp([x, 6, z], 0.22, x === 0 ? rankOf(i) : 3.5);
      }
      kit.far("steelOrange").bar([0, 5, long / 2], [0, 5, -long / 2], 2.4, 0.5);
      kit.solid([0, 5, long / 2], [0, 5, -long / 2], 15, 1.5);
    },
  };
}
const rankOf = (i: number): number => (i === 0 ? 0 : 30 * Math.min(8, (i & -i) * 2));

export const airports: readonly Model[] = [
  twa,
  jfkTower,
  lgaTower,
  ewrTower,
  ...PIERS.map(approach),
];
