/** The bridges of the Tiber, and the white walls that hold it. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { P2, V3 } from "@vektor/shell/shape";
import { balustrade } from "../../paris/models/parts";
import { figure } from "./figure";

/** A point of a bridge's line: x, the height of its road, z, and half the width to its outer faces. */
type Row = readonly [number, number, number, number];

interface Arches {
  /** The line, evenly or not; metres of the world. */
  rows: readonly Row[];
  /** Metres along the line where each arch begins and ends. */
  spans: readonly P2[];
  water: number;
}

const length = (a: Row, b: Row): number => Math.hypot(b[0] - a[0], b[2] - a[2]);

/** A bridge's line as a function of the metres along it, seen from `at`. */
function line(rows: readonly Row[], at: V3) {
  const long = [0];
  for (let i = 1; i < rows.length; i++) long.push(long[i - 1]! + length(rows[i - 1]!, rows[i]!));
  const all = long.at(-1)!;
  /** `out` metres beside the line, `h` above the road; `side` -1 or 1. */
  const point = (s: number, side: number, out = 0, h = 0): V3 => {
    const i = Math.max(
      1,
      long.findIndex((l) => l >= Math.min(s, all) - 1e-6),
    );
    const [a, b] = [rows[i - 1]!, rows[i]!];
    const t = (s - long[i - 1]!) / (long[i]! - long[i - 1]!);
    const d = length(a, b);
    const wide = a[3] + (b[3] - a[3]) * t + out;
    return [
      a[0] + (b[0] - a[0]) * t - at[0] - (side * wide * (b[2] - a[2])) / d,
      a[1] + (b[1] - a[1]) * t + h - at[1],
      a[2] + (b[2] - a[2]) * t - at[2] + (side * wide * (b[0] - a[0])) / d,
    ];
  };
  return { all, point };
}

/** Faces, soffits and piers of stone arches under a road, cut stones round each arch, a cornice. */
function arches(
  kit: Kit,
  at: V3,
  { rows, spans, water }: Arches,
  ringed = true,
): ReturnType<typeof line> {
  const way = line(rows, at);
  const { all, point } = way;
  const road = (s: number): number => point(s, 1)[1] + at[1];
  /** The underside at `s`: the arch, or deep in the water where a pier or the bank is. */
  const soffit = (s: number): number => {
    const span = spans.find(([a, b]) => s > a && s < b);
    if (!span) return water - 2;
    const [a, b] = span;
    const u = (2 * (s - a)) / (b - a) - 1;
    const spring = water + 0.9;
    const crown = road((a + b) / 2) - 1.5;
    return Math.min(
      road(s) - 1.1,
      spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - u * u * 0.96)),
    );
  };
  const cuts = new Set<number>([0, all]);
  for (let s = 0; s < all; s += 4) cuts.add(s);
  for (const [a, b] of spans)
    for (let i = 0; i <= 14; i++) cuts.add(a + ((b - a) * (1 - Math.cos((i / 14) * Math.PI))) / 2);
  const steps = [...cuts].toSorted((a, b) => a - b);
  const deep = (s: number, side: number): V3 => {
    const p = point(s, side);
    return [p[0], soffit(s) - at[1], p[2]];
  };
  for (let i = 1; i < steps.length; i++) {
    const [a, b] = [steps[i - 1]!, steps[i]!];
    if (b - a < 0.05) continue;
    // Where a piece begins or ends an arch, look just inside it.
    const [p, q] = [a + 0.001, b - 0.001];
    for (const side of [-1, 1]) {
      const [lo, hi] = [deep(p, side), deep(q, side)];
      const out = point((a + b) / 2, side, 1);
      const inn = point((a + b) / 2, side, 0);
      const normal: V3 = [out[0] - inn[0], 0, out[2] - inn[2]];
      kit
        .both("floodStoneMid")
        .facing([lo, hi, point(q, side, 0, -0.2), point(p, side, 0, -0.2)], normal);
      kit.near("floodStone").bar(point(a, side, 0.2, -0.55), point(b, side, 0.2, -0.55), 0.5, 0.45);
      kit.near("floodStoneDim").bar(point(a, side, 0.05, -1), point(b, side, 0.05, -1), 0.2, 0.45);
      const under = spans.some(([x, y]) => (a + b) / 2 > x && (a + b) / 2 < y);
      if (under && ringed) {
        const ring = (s: number, v: V3): V3 => {
          const e = point(s, side, 0.12);
          return [e[0], v[1] + 0.35, e[2]];
        };
        kit.near("floodStone").bar(ring(p, lo), ring(q, hi), 0.3, 0.75);
      }
    }
    kit
      .near("floodStoneDim")
      .facing([deep(p, -1), deep(q, -1), deep(q, 1), deep(p, 1)], [0, -1, 0]);
  }
  // Piers: cutwaters against the stream on both sides.
  for (let i = 1; i < spans.length; i++) {
    const [a, b] = [spans[i - 1]![1], spans[i]![0]];
    const m = (a + b) / 2;
    const top = water + 0.9 + (road(m) - water) * 0.4 - at[1];
    for (const side of [-1, 1]) {
      const flat = (s: number, out: number, y: number): V3 => {
        const p = point(s, side, out);
        return [p[0], y, p[2]];
      };
      const nose: V3 = flat(m, (b - a) * 0.8, 0);
      for (const [s, sign] of [
        [a, -1],
        [b, 1],
      ] as const) {
        const normal = flat(m + sign * 4, 2, 0);
        const mid = flat(m, 0, 0);
        kit
          .both("floodStone")
          .facing(
            [
              flat(s, 0, water - 2 - at[1]),
              [nose[0], water - 2 - at[1], nose[2]],
              [nose[0], top, nose[2]],
              flat(s, 0, top),
            ],
            [normal[0] - mid[0], 0, normal[2] - mid[2]],
          );
      }
      kit
        .near("floodStoneMid")
        .facing([flat(a, 0, top), [nose[0], top, nose[2]], flat(b, 0, top)], [0, 1, 0]);
    }
  }
  return way;
}

/** A stone balustrade along both edges. */
function parapets(kit: Kit, { all, point }: ReturnType<typeof line>, lamps = 16): void {
  const count = Math.ceil(all / 8);
  for (let i = 0; i < count; i++) {
    const [a, b] = [(i / count) * all, ((i + 1) / count) * all];
    for (const side of [-1, 1]) {
      balustrade(kit, point(a, side), point(b, side), "floodStone");
      kit.far("floodStone").bar(point(a, side, 0, 0.6), point(b, side, 0, 0.6), 0.4, 1);
    }
  }
  for (let s = lamps / 2; s < all; s += lamps)
    for (const side of [-1, 1]) {
      kit.near("bronzeDark").lathe(
        point(s, side, 0, 1.05),
        [
          [0, 0.17],
          [0.35, 0.15],
          [0.45, 0.08],
          [1.5, 0.06],
          [1.6, 0.11],
          [1.7, 0.05],
          [2.7, 0.045],
          [2.8, 0.13],
          [2.86, 0.13],
        ],
        8,
      );
      kit.near("lampAmber").lathe(
        point(s, side, 0, 3.9),
        [
          [0, 0.1],
          [0.08, 0.19],
          [0.2, 0.23],
          [0.33, 0.18],
          [0.43, 0],
        ],
        8,
      );
    }
}

const middle = (rows: readonly Row[]): V3 => {
  const p = rows[Math.floor(rows.length / 2)]!;
  return [p[0], 0, p[2]];
};
/** Rows of the course, their width beside it: half the way there and so much. */
const beside = (points: readonly Row[]): Row[] =>
  points.map(([x, y, z, half]) => [x, y, z, half + 1.15]);

/** Ponte Cavour: five arches of white stone under the course. */
const CAVOUR = beside([
  [-399.7, 18.68, -1060.2, 7],
  [-400.7, 19.58, -1044.2, 7],
  [-402.4, 20.67, -1028.3, 7],
  [-404.8, 21.91, -1012.5, 6.9],
  [-405.7, 22.22, -1008.6, 6.55],
  [-406.9, 22.52, -1004.8, 5.95],
  [-408.6, 22.82, -1001.2, 5.6],
  [-411, 23.11, -998, 5.75],
  [-414.3, 23.38, -995.7, 5.75],
  [-418, 23.62, -994.4, 5.5],
  [-422, 23.83, -993.8, 5.5],
  [-426, 24.02, -993.7, 5.5],
  [-442, 24.66, -994.7, 5.5],
  [-457.9, 24.93, -996.2, 5.5],
  [-481.8, 24.35, -998.4, 5.5],
  [-505.7, 23.15, -1000.7, 5.5],
  [-521.6, 22.4, -1002, 5.5],
  [-537.6, 21.81, -1002.2, 5.3],
  [-545.4, 21.48, -1000.5, 4.6],
  [-552, 21.07, -996.1, 4.5],
  [-560.6, 20.18, -982.7, 4.5],
  [-566.9, 19.35, -968, 4.5],
  [-572, 18.76, -952.8, 4.5],
]);
const cavour: Model = {
  id: "ponte-cavour",
  at: middle(CAVOUR),
  far: 600,
  build(kit) {
    // The five arches over the river, plain ramps before and behind.
    const spans = Array.from({ length: 5 }, (_, i): P2 => [56 + i * 23.6, 56 + i * 23.6 + 20]);
    const way = arches(kit, this.at, { rows: CAVOUR, spans, water: 17.3 });
    parapets(kit, way);
  },
};

const VITTORIO = beside([
  [-1387.5, 18.56, -640.9, 4.5],
  [-1371.6, 19.14, -640.3, 4.7],
  [-1358, 19.67, -632.3, 5.6],
  [-1346.3, 20.14, -621.3, 5.6],
  [-1335, 20.76, -609.9, 6.6],
  [-1323.8, 21.47, -598.5, 7],
  [-1306.9, 22.21, -581.5, 7],
  [-1295.7, 22.16, -570.1, 7],
  [-1284.4, 21.62, -558.8, 7],
  [-1273.1, 20.77, -547.4, 7],
  [-1261.9, 19.93, -536, 6.6],
  [-1250.6, 19.23, -524.6, 5.6],
  [-1233.8, 18.41, -507.5, 5.5],
  [-1216.4, 17.87, -491, 5.5],
  [-1204.7, 17.7, -480.1, 5.6],
]);

/** Ponte Vittorio Emanuele: three flat arches, groups of marble over the piers, winged bronzes on four tall plinths. */
const vittorio: Model = {
  id: "ponte-vittorio",
  at: middle(VITTORIO),
  far: 700,
  build(kit) {
    const spans: P2[] = [
      [60, 89],
      [94, 128],
      [133, 162],
    ];
    const way = arches(kit, this.at, { rows: VITTORIO, spans, water: 15.2 });
    const { point, all } = way;
    parapets(kit, way, 20);
    for (const side of [-1, 1]) {
      for (const s of [91.5, 130.5]) {
        const p = point(s, side, 1.6, 0);
        kit.both("floodStone").box([p[0], p[1] - 1.4, p[2]], [2.8, 2.8, 2.8]);
        const q = point(s + 1, side, 1.6, 0);
        const [ux, uz] = [q[0] - p[0], q[2] - p[2]];
        const turn = Math.atan2(-uz, ux) + (side > 0 ? 0 : Math.PI);
        for (const [k, high] of [3.4, 4.6, 3.2].entries())
          figure(kit, [p[0] + ux * (k - 1) * 0.85, p[1], p[2] + uz * (k - 1) * 0.85], {
            high,
            light: "floodStoneMid",
            dark: "floodStoneDim",
            turn: turn + (k - 1) * 0.5,
            pose: k === 1 ? 1 : 0.35 * k,
          });
      }
      for (const s of [44, Math.min(178, all - 8)]) {
        const p = point(s, side, 1.9, 0);
        const foot = 14 - this.at[1];
        const box = (w: number, from: number, to: number, stuff: "floodStone" | "floodStoneMid") =>
          kit.both(stuff).box([p[0], (from + to) / 2, p[2]], [w, to - from, w]);
        box(3, foot, p[1] + 0.8, "floodStoneMid");
        box(3.4, p[1] + 0.8, p[1] + 1.4, "floodStone");
        box(2.2, p[1] + 1.4, p[1] + 7.6, "floodStone");
        box(3, p[1] + 7.6, p[1] + 8.4, "floodStone");
        const q = point(s + 2, side, 1.9, 0);
        figure(kit, [p[0], p[1] + 8.4, p[2]], {
          high: 4.6,
          light: "floodCopper",
          dark: "floodCopperMid",
          turn: Math.atan2(p[2] - q[2], q[0] - p[0]),
          wings: true,
          pose: 1,
        });
      }
    }
  },
};

/** Ponte Sant'Angelo: five round arches and ten angels, for people on foot. The map has no road on it. */
const ANGELS: Row[] = Array.from({ length: 13 }, (_, i): Row => {
  const t = i / 12;
  return [
    -1131 + t * 5,
    15.2 + 3.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.3 - 0.12))) ** 0.5,
    -728 + t * 144,
    5.4,
  ];
});
const santAngelo: Model = {
  id: "ponte-sant-angelo",
  at: [-1128.5, 0, -656],
  far: 700,
  build(kit) {
    const spans: P2[] = [
      [27, 40],
      [43.5, 62.5],
      [66, 85],
      [88.5, 107.5],
      [111, 122],
    ];
    const way = arches(kit, this.at, { rows: ANGELS, spans, water: 12.2 });
    const { all, point } = way;
    for (let i = 0; i < 24; i++) {
      const [a, b] = [(i / 24) * all, ((i + 1) / 24) * all];
      kit
        .both("limestone")
        .facing([point(a, -1), point(b, -1), point(b, 1), point(a, 1)], [0, 1, 0]);
    }
    parapets(kit, way, 200);
    for (const s of [25, 41.7, 64.2, 86.7, 109.2])
      for (const side of [-1, 1]) {
        const p = point(s, side, 0.3, 0);
        kit.near("floodStone").box([p[0], p[1] + 1, p[2]], [1.4, 2.2, 1.4]);
        kit.near("floodStoneMid").box([p[0], p[1] + 2.3, p[2]], [1.8, 0.4, 1.8]);
        kit.near("lampAmber").box([p[0], p[1] + 0.3, p[2]], [1.6, 0.2, 1.6]);
        figure(kit, [p[0], p[1] + 2.5, p[2]], {
          high: 3.4,
          light: "floodCream",
          dark: "floodStoneMid",
          turn: (side * Math.PI) / 2,
          wings: true,
          pose: (s % 10) / 10,
        });
      }
  },
};

/** Ponte Umberto I: three arches under the two roads of the map, by the palace of justice. */
const UMBERTO: Row[] = [
  [-739.5, 21.5, -792, 12.5],
  [-728, 22.9, -766, 12.5],
  [-719.5, 23.9, -746, 12.5],
  [-708.5, 24.2, -720, 12.5],
  [-696.5, 22.8, -692, 12.5],
];
const umberto: Model = {
  id: "ponte-umberto",
  at: [-718, 0, -742],
  far: 600,
  build(kit) {
    const spans: P2[] = [
      [14, 37],
      [42, 68],
      [73, 96],
    ];
    parapets(kit, arches(kit, this.at, { rows: UMBERTO, spans, water: 17.4 }), 18);
  },
};

/** The two banks, as the map draws the water, from east to west. */
const BANKS: readonly (readonly P2[])[] = [
  [
    [-421, -1023],
    [-430, -1004],
    [-450, -946],
    [-467, -910],
    [-484, -879],
    [-517, -834],
    [-586, -768],
    [-633, -737],
    [-689, -708],
    [-769, -675],
    [-806, -662],
    [-851, -650],
    [-892, -641],
    [-934, -634],
    [-1024, -620],
    [-1075, -601],
    [-1152, -595],
    [-1203, -583],
    [-1243, -560],
    [-1289, -517],
    [-1308, -489],
    [-1325, -432],
  ],
  [
    [-518, -1024],
    [-531, -962],
    [-552, -917],
    [-582, -872],
    [-634, -825],
    [-698, -792],
    [-755, -765],
    [-813, -745],
    [-881, -725],
    [-1020, -706],
    [-1108, -696],
    [-1144, -706],
    [-1202, -678],
    [-1247, -671],
    [-1319, -613],
    [-1350, -580],
    [-1386, -528],
    [-1395, -470],
  ],
];
/** Where bridges cross the walls: middle and how far round it nothing stands. */
const GAPS: readonly (readonly [number, number, number])[] = [
  [-425, -996, 24],
  [-538, -1000, 30],
  [-1328, -603, 24],
  [-1262, -537, 24],
  [-1130, -701, 8],
  [-1128, -594, 8],
  [-738, -770, 17],
  [-701, -700, 17],
];
const AT: V3 = [-900, 0, -720];

/** Tall battered walls of travertine from the water up to the streets, a pale parapet, lamps. */
const walls: Model = {
  id: "muraglioni",
  at: AT,
  far: 900,
  build(kit) {
    BANKS.forEach((bank, side) => {
      let number = 0;
      for (let i = 1; i < bank.length; i++) {
        const [a, b] = [bank[i - 1]!, bank[i]!];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        // Towards the water: the first bank has it on the west and north of it, the second the other way.
        const s = side ? -1 : 1;
        const n: P2 = [(s * (b[1] - a[1])) / long, (-s * (b[0] - a[0])) / long];
        // Far away one face to a stretch is enough.
        const mid: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (!GAPS.some(([x, z, r]) => Math.hypot(mid[0] - x, mid[1] - z) < r + long / 2)) {
          const far = ([x, z]: P2, out: number, y: number): V3 => [
            x + n[0] * out - AT[0],
            y,
            z + n[1] * out - AT[2],
          ];
          kit
            .far("floodStoneDim")
            .facing(
              [far(a, 2.4, 10), far(b, 2.4, 10), far(b, 0.4, 19), far(a, 0.4, 19)],
              [n[0], 0.2, n[1]],
            );
          kit.far("floodStoneMid").bar(far(a, 0, 19.4), far(b, 0, 19.4), 0.9, 0.4);
        }
        const count = Math.ceil(long / 9);
        for (let k = 0; k < count; k++, number++) {
          const at = (t: number, out: number, y: number): V3 => [
            a[0] + (b[0] - a[0]) * t + n[0] * out - AT[0],
            y,
            a[1] + (b[1] - a[1]) * t + n[1] * out - AT[2],
          ];
          const [p, q] = [k / count, (k + 1) / count];
          const m = at((p + q) / 2, 0, 0);
          if (GAPS.some(([x, z, r]) => Math.hypot(m[0] + AT[0] - x, m[2] + AT[2] - z) < r))
            continue;
          const face: V3 = [n[0], 0.2, n[1]];
          kit
            .near(number % 5 ? "floodStoneDim" : "floodStoneMid")
            .facing([at(p, 2.4, 10), at(q, 2.4, 10), at(q, 0.4, 18.6), at(p, 0.4, 18.6)], face);
          kit
            .near("floodStoneDim")
            .facing(
              [at(p, -0.4, 16), at(q, -0.4, 16), at(q, -0.4, 19.4), at(p, -0.4, 19.4)],
              [-n[0], 0, -n[1]],
            );
          kit.near("floodStone").bar(at(p, 0.35, 18.7), at(q, 0.35, 18.7), 0.7, 0.35);
          kit.near("floodStoneMid").bar(at(p, 0, 19.4), at(q, 0, 19.4), 0.9, 0.4);
          if (number % 3 === 0) {
            kit.near("floodStoneMid").bar(at(p, 2.3, 10.4), at(p, 0.35, 18.6), 1.1, 0.5);
            kit.near("lampAmber").box(at(p, 1, 17.2), [0.3, 0.45, 0.3]);
          }
        }
      }
    });
  },
};

export const BRIDGES: readonly Model[] = [cavour, vittorio, santAngelo, umberto, walls];
