/** Towers of the Loop and its edges, the wheel on the pier and the fountain in the park. Local axes: x east, z south. */
import type { Engine, Material } from "@vektor/engine";
import { Kit, type Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { circle, cut, type P2, rank, rect } from "@vektor/shell/shape";

type Stuff = Parameters<Kit["near"]>[0];

/** A rectangle from its sides. */
const span = (x0: number, x1: number, z0: number, z1: number): P2[] =>
  rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
/** A rectangle grown by `by` on every side. */
const grown = (x0: number, x1: number, z0: number, z1: number, by: number): P2[] =>
  span(x0 - by, x1 + by, z0 - by, z1 + by);

/** Calls `at` for points every `gap` metres or less along the sides of an outline, with the way out. */
function along(outline: readonly P2[], gap: number, at: (p: P2, out: P2, i: number) => void): void {
  let turn = 0;
  outline.forEach(([x, z], i) => {
    const [u, w] = outline[(i + 1) % outline.length]!;
    turn += x * w - u * z;
  });
  const s = turn > 0 ? 1 : -1;
  let k = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(long / gap));
    const out: P2 = [(s * (b[1] - a[1])) / long, (-s * (b[0] - a[0])) / long];
    for (let j = 0; j < n; j++)
      at([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n], out, k++);
  });
}

/** A rim of bars round an outline at height y. */
function rim(kit: Kit, stuff: Stuff, outline: readonly P2[], y: number, wide: number, high = wide) {
  const path = [...outline, outline[0]!].map(([x, z]): V3 => [x, y, z]);
  kit.both(stuff).bars(path, wide, high);
}

/* 1973, nine tubes: black aluminium, bronze glass. */
const TUBE_X = [-35.6, -11.8, 11.6, 35.2] as const;
const TUBE_Z = [-35.6, -12, 11.3, 35] as const;
/** Heights by rows from north to south, west to east. */
const TUBES = [
  [200, 355, 260],
  [442, 442, 355],
  [260, 355, 200],
] as const;
const BELTS = [
  [116, 126],
  [246, 256],
  [343, 353],
  [426, 439],
] as const;

export const steppedTower: Model = {
  id: "stepped-tower",
  marks: [8],
  at: [-737.6, 5, 1234.3],
  far: 600,
  build(kit) {
    TUBES.forEach((row, j) =>
      row.forEach((high, i) => {
        const [x0, x1, z0, z1] = [TUBE_X[i]!, TUBE_X[i + 1]!, TUBE_Z[j]!, TUBE_Z[j + 1]!];
        const plan = span(x0, x1, z0, z1);
        kit
          .both("curtainDark")
          .walls(plan, { from: -8, to: high, bay: 1.55, storey: 3.9, top: false });
        kit.both("black").walls(grown(x0, x1, z0, z1, -0.1), { from: high - 1, to: high });
        // Louvre belts, and one at the top of every tube.
        for (const [a, b] of [
          ...BELTS.filter((belt) => belt[1] < high - 8),
          [high - 7, high + 0.6],
        ]) {
          kit
            .both("black")
            .walls(grown(x0, x1, z0, z1, 0.3), { from: a!, to: b!, top: false, bottom: true });
          for (let y = a! + 2; y < b! - 1; y += 2.6)
            kit
              .near("steelDark")
              .walls(grown(x0, x1, z0, z1, 0.36), { from: y - 0.25, to: y + 0.25, top: false });
        }
        // The black columns every 4.6 m.
        along(plan, 4.6, ([x, z], [u, w], k) => {
          kit.near("lineDark").line(
            [
              [x + u * 0.25, 9, z + w * 0.25],
              [x + u * 0.25, high, z + w * 0.25],
            ],
            0.22,
            rank(k, 4.6),
          );
          kit.near("black").bar([x + u * 0.3, -5, z + w * 0.3], [x + u * 0.3, 9, z + w * 0.3], 0.8);
        });
      }),
    );
    // The lit lobby and the low wings round the foot.
    kit.both("warmWindow").walls(grown(-35.6, 35.2, -35.6, 35, 0.12), { from: -5, to: 8.4 });
    rim(kit, "black", grown(-35.6, 35.2, -35.6, 35, 0.5), 9, 0.8, 1.4);
    for (const [plan, high] of [
      [span(-39.4, -19.5, 38.6, 56.2), 25],
      [span(12.6, 35.7, 35.2, 62), 21],
      [span(-51.5, -35.6, -33.2, -10), 20],
      [span(-42, -23, 66.6, 76.6), 18],
    ] as const) {
      kit.both("curtainDark").walls(plan, { from: -8, to: high });
      rim(kit, "black", plan, high, 0.7, 1.1);
      rim(kit, "lampWarm", plan, 4.6, 0.25);
    }
    // The two antennas, lit white at their feet.
    for (const [x, z] of [
      [-24.4, 0.3],
      [2.2, 0],
    ] as const) {
      kit.both("floodSteelWhite").walls(circle(x, z, 4.4, 10), { from: 442, to: 449 });
      kit.both("lampWhite").walls(circle(x, z, 4.6, 10), { from: 449, to: 450.2 });
      let from = 450;
      for (const [to, r] of [
        [470, 1.9],
        [492, 1.35],
        [512, 0.85],
        [527, 0.4],
      ] as const) {
        kit.both("floodSteelWhite").walls(circle(x, z, r, 6), { from, to });
        kit.near("steelDark").walls(circle(x, z, r + 0.45, 8), { from: to - 0.8, to });
        kit.both("lineLampRed").lamp([x, to + 0.4, z], 0.7);
        from = to;
      }
    }
    for (const [x, z] of [
      [-30, -6],
      [-18, 6],
      [8, 6],
    ] as const)
      kit.both("lineWhite").line(
        [
          [x, 442, z],
          [x, 466, z],
        ],
        0.35,
      );
  },
};

/* 1984, white, its top cut at a slant into a diamond. */
type Cut = (p: P2) => number;

/** Walls under a slanted roof, ribbon windows and white bands. */
function slanted(kit: Kit, outline: readonly P2[], height: Cut, out: (i: number) => P2): void {
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const way = out(i);
    const [ha, hb] = [height(a), height(b)];
    const at = (t: number, y: number, o = 0): V3 => [
      a[0] + (b[0] - a[0]) * t + way[0] * o,
      y,
      a[1] + (b[1] - a[1]) * t + way[1] * o,
    ];
    const face: V3 = [way[0], 0, way[1]];
    kit.both("curtainDark").facing([at(0, -6), at(1, -6), at(1, hb), at(0, ha)], face);
    // Bands every storey, cut off where the roof comes down.
    for (const [level, step, thick] of [
      ["near", 3.9, 1.5],
      ["far", 11.7, 4.5],
    ] as const) {
      for (let y = 10; y < Math.max(ha, hb) - 0.5; y += step) {
        const part = (h: number): number => (h - y) / (hb - ha || 1e-9);
        const top = Math.min(y + thick, Math.max(ha, hb));
        let [from, to] = [0, 1];
        if (hb > ha) from = Math.max(0, part(ha));
        else if (hb < ha) to = Math.min(1, -(ha - y) / (hb - ha));
        if (to - from < 0.02) continue;
        const h = (t: number) => Math.max(y, Math.min(top, ha + (hb - ha) * t));
        kit[level]("floodSteelWhite").facing(
          [at(from, y, 0.25), at(to, y, 0.25), at(to, h(to), 0.25), at(from, h(from), 0.25)],
          face,
        );
      }
    }
  });
}

const sliced = ([x, z]: P2): P2 => [x - 168, z - 574];
/** From 177 m at the north-west corner to 125 m at the south-east one. */
const slope = (p: P2): number => {
  const t = ((p[0] + 19) / 39 + (p[1] + 22) / 45) / 2;
  return 177 - 52 * Math.max(0, Math.min(1, t));
};

export const slicedTower: Model = {
  id: "sliced-tower",
  marks: [9],
  at: [168, 3.8, 574],
  far: 1300,
  build(kit) {
    // The two halves, a slot between them along the diagonal.
    const halves: [P2[], number][] = [
      [
        (
          [
            [151.5, 552],
            [186.9, 551.4],
            [187.6, 589],
          ] as const
        ).map(sliced),
        0,
      ],
      [
        (
          [
            [185, 597.1],
            [149.3, 597.6],
            [148.5, 558],
          ] as const
        ).map(sliced),
        4.5,
      ],
    ];
    for (const [outline, lower] of halves) {
      const height: Cut = (p) => slope(p) - lower;
      const [a, b, c] = outline as [P2, P2, P2];
      const mid: P2 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
      slanted(kit, outline, height, (i) => {
        const [p, q] = [outline[i]!, outline[(i + 1) % 3]!];
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
        let n: P2 = [(q[1] - p[1]) / long, -(q[0] - p[0]) / long];
        if (n[0] * (p[0] - mid[0]) + n[1] * (p[1] - mid[1]) < 0) n = [-n[0], -n[1]];
        return n;
      });
      const top = outline.map(([x, z]): V3 => [x, height([x, z]), z]);
      kit.both("glass").facing(top, [0.6, 1, 0.6]);
      // Slats across the diamond.
      for (let k = 1; k < 14; k++) {
        const t = k / 14;
        const mix = (p: V3, q: V3): V3 => [
          p[0] + (q[0] - p[0]) * t,
          p[1] + (q[1] - p[1]) * t + 0.25,
          p[2] + (q[2] - p[2]) * t,
        ];
        kit.near("lineWhite").line([mix(top[0]!, top[1]!), mix(top[0]!, top[2]!)], 0.2, rank(k, 3));
      }
      // The edges in white light.
      top.forEach((p, i) => kit.both("lampWhite").bar(p, top[(i + 1) % 3]!, 0.9, 0.9, true));
    }
    // The small piece at the north-west corner.
    const corner = (
      [
        [161.9, 564.8],
        [158, 568.5],
        [148.5, 559.3],
        [152.4, 555.5],
      ] as const
    ).map(sliced);
    kit.both("curtainDark").walls(corner, { from: -6, to: 152.5 });
    for (let y = 10; y < 152; y += 3.9) rim(kit, "floodSteelWhite", corner, y, 0.3, 1.3);
    // Lobby.
    kit.both("warmWindow").walls(span(-18, 18, -20, 21), { from: -3, to: 7 });
    for (let x = -18; x <= 19; x += 4.6)
      for (const z of [-22, 23.4]) kit.near("white").bar([x, -3, z], [x, 9, z], 0.9);
  },
};

/* 1973, white granite: nothing but piers from the ground to the sky. */
export const marbleTower: Model = {
  id: "marble-tower",
  marks: [10],
  at: [451.9, 1.7, 524],
  far: 1400,
  build(kit) {
    const [w, d] = [15.5, 16.2];
    const core = cut(0, 0, w * 2 - 1.6, d * 2 - 1.6, 2.4, true);
    kit.both("curtainDark").walls(core, { from: 9, to: 340, bay: 1.5, storey: 4.1 });
    for (let side = 0; side < 4; side++) {
      const [c, s] = [[1, 0, -1, 0][side]!, [0, 1, 0, -1][side]!];
      const [half, out] = side % 2 ? [w, d] : [d, w];
      const at = (u: number, o: number): P2 => [c * o - s * u, s * o + c * u];
      const n = 10;
      for (let i = 0; i <= n; i++) {
        const u = -half + 2.2 + ((half - 2.2) * 2 * i) / n;
        const [p, tip, q] = [at(u - 0.6, out - 0.85), at(u, out + 0.25), at(u + 0.6, out - 0.85)];
        const normal: V3 = [c, 0, s];
        for (const [from, to, lit, bare] of [
          [-6, 312, "floodStoneDim", "marble"],
          [312, 346, "floodWhite", "floodWhite"],
        ] as const)
          for (const [a, b, stuff] of [
            [p, tip, lit],
            [tip, q, bare],
          ] as const)
            kit.both(stuff).facing(
              [
                [a[0], from, a[1]],
                [b[0], from, b[1]],
                [b[0], to, b[1]],
                [a[0], to, a[1]],
              ],
              normal,
            );
      }
      // The notched corners.
      const q = at(half - 1.2, out - 2);
      kit.both("floodSteelWhite").walls(rect(q[0], q[1], 1.6, 1.6), { from: -6, to: 312 });
      kit.both("floodWhite").walls(rect(q[0], q[1], 1.6, 1.6), { from: 312, to: 346 });
    }
    // The soft light of the top: white spandrels and a cap.
    for (let y = 316; y < 340; y += 4.1) rim(kit, "floodWhite", core, y, 0.2, 1.4);
    kit.both("floodWhite").walls(cut(0, 0, w * 2, d * 2, 2.2, true), { from: 340, to: 346 });
    kit.both("lineLampRed").lamp([0, 348, 0], 0.7);
    // Lobby and the low base round it.
    kit.both("warmWindow").walls(core, { from: -4, to: 9, top: false });
    rim(kit, "marble", core, 9, 1.6, 1);
    for (const [plan, y] of [
      [span(-29.5, 29.5, -30, -24), 6],
      [span(-29.5, -24, -24, 29.5), 6],
      [span(24, 29.5, -24, 29.5), 6],
      [span(-24, 24, 24, 29.5), 6],
    ] as const) {
      kit.both("marble").walls(plan, { from: -6, to: y });
      rim(kit, "lampWarm", plan, y + 0.1, 0.2);
    }
  },
};

/* 2020, three stems of stacked frustums. */
const GLASS = ["curtainGreen", "curtain", "curtainBlue"] as const;

export const threeStems: Model = {
  id: "three-stems",
  marks: [11],
  at: [794, 0.9, 305],
  far: 1500,
  build(kit) {
    const stems = [
      { x: -26.5, high: 363, z: -1.8 },
      { x: 0, high: 259, z: 1.2 },
      { x: 26.5, high: 179, z: 4.6 },
    ];
    stems.forEach(({ x, high, z }, stem) => {
      const n = Math.round(high / 45);
      const each = high / n;
      /** 0 narrow, 1 wide: neighbours take turns, so that one fills what the other leaves. */
      const wide = (i: number) => (i + stem) % 2;
      const plan = (t: number): P2[] => rect(x, z, 23.2 + 6.4 * t, 24 + 5 * t);
      const open = stem === 0 ? [298, 307] : [-1, -1];
      for (let i = 0; i < n; i++) {
        const [a, b] = [wide(i), wide(i + 1)];
        for (let k = 0; k < 3; k++) {
          const [p, q] = [a + ((b - a) * k) / 3, a + ((b - a) * (k + 1)) / 3];
          let [from, to] = [(i + k / 3) * each, (i + (k + 1) / 3) * each];
          if (i === 0 && k === 0) from = -5;
          const tint = GLASS[Math.min(2, Math.floor(((p + q) / 2) * 3))]!;
          // The floor that the wind blows through.
          const pieces: [number, number][] =
            to <= open[0]! || from >= open[1]!
              ? [[from, to]]
              : [
                  [from, open[0]!],
                  [open[1]!, to],
                ];
          for (const [f, t] of pieces) {
            if (t - f < 0.5) continue;
            const mix = (y: number) => p + ((q - p) * (y - from)) / (to - from);
            kit.both(tint).walls(plan(mix(f)), {
              from: f,
              to: t,
              into: plan(mix(t)),
              bay: 1.5,
              storey: 3.4,
              top: t === open[0] || (i === n - 1 && k === 2),
              bottom: f === open[1],
            });
          }
        }
        rim(kit, "steelPale", plan(a), Math.max(1, i * each), 0.35, 0.7);
        // Fine edges that show the waves.
        const [low, up] = [plan(a), plan(b)];
        low.forEach(([u, v], c) =>
          kit.near("linePale").line(
            [
              [u, i * each, v],
              [up[c]![0], (i + 1) * each, up[c]![1]],
            ],
            0.25,
          ),
        );
      }
      rim(kit, "lampWhite", plan(wide(n)), high + 0.4, 0.5);
      kit.both("steelDark").walls(rect(x, z, 14, 14), { from: high, to: high + 3 });
      kit.both("warmWindow").walls(rect(x, z, plan(wide(0))[1]![0] - x + 14, 26), {
        from: -4,
        to: 7,
        top: false,
      });
    });
    // What holds the upper floors over the open one.
    for (const [u, v] of rect(-26.5, -1.8, 20, 21))
      kit.both("steelPale").bar([u, 298, v], [u, 307, v], 1.4);
    kit.both("lampWhite").walls(rect(-26.5, -1.8, 9, 9), { from: 298, to: 307 });
    kit.both("lineLampRed").lamp([-26.5, 368, -1.8], 0.7);
    // The low neighbour.
    kit.both("curtainBlue").walls(span(39.8, 66, -7, 25), { from: -5, to: 59 });
    kit.both("curtain").walls(span(-13.5, 11.8, -21.6, -13), { from: -5, to: 34 });
  },
};

/* 2009, a plain glass box in white slabs that swell like water. */
/** How far the slab at y stands out, `s` metres round the box. */
const swell = (s: number, y: number): number => {
  const a = Math.sin(s / 7.5 + 2.4 * Math.sin(y / 21) + y / 37);
  const b = Math.sin(s / 13 - y / 11 + 1.3 * Math.sin(s / 29));
  return 0.35 + 3.15 * Math.max(0, Math.min(1, 0.15 + (a + b) * 0.6));
};
export const waveTower: Model = {
  id: "wave-tower",
  marks: [12],
  at: [568, 1.3, 387],
  far: 450,
  ahead: 100,
  build(kit) {
    const [x0, x1, z0, z1] = [-24.4, 24.4, -11.6, 11.6];
    kit
      .both("curtainBlue")
      .walls(span(x0, x1, z0, z1), { from: -5, to: 259, bay: 1.6, storey: 3.2 });
    const corners = span(x0, x1, z0, z1);
    const outs: P2[] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
    for (const [level, gap, every] of [
      ["near", 3.6, 1],
      ["far", 9, 4],
    ] as const) {
      const ring: { p: P2; out: P2; s: number }[] = [];
      let s = 0;
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % 4]!;
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.round(long / gap);
        for (let k = 0; k < n; k++) {
          const [o, before] = [outs[i]!, outs[(i + 3) % 4]!];
          ring.push({
            p: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n],
            out: k ? o : [o[0] + before[0], o[1] + before[1]],
            s: s + (long * k) / n,
          });
        }
        s += long;
      });
      const slab = kit[level]("marble");
      for (let floor = 1; floor <= 80; floor += every) {
        const y = 9 + floor * 3.1;
        const edge = ring.map(({ p, out, s: round }): P2 => {
          const o = swell(round, y);
          return [p[0] + out[0] * o, p[1] + out[1] * o];
        });
        ring.forEach((a, i) => {
          const j = (i + 1) % ring.length;
          const [b, e, f] = [ring[j]!, edge[i]!, edge[j]!];
          const out: V3 = [a.out[0] + b.out[0], 0, a.out[1] + b.out[1]];
          const high = level === "near" ? 0.45 : 1.1;
          // The crests catch the light, so that the ripples show.
          const crest = swell(a.s, y) + swell(b.s, y) > 3.6;
          kit[level](crest ? "floodSteelWhite" : "marble").facing(
            [
              [e[0], y - high, e[1]],
              [f[0], y - high, f[1]],
              [f[0], y, f[1]],
              [e[0], y, e[1]],
            ],
            out,
          );
          for (const [h, up] of level === "near"
            ? ([
                [0, 1],
                [-high, -1],
              ] as const)
            : ([[0, 1]] as const))
            slab.facing(
              [
                [a.p[0], y + h, a.p[1]],
                [b.p[0], y + h, b.p[1]],
                [f[0], y + h, f[1]],
                [e[0], y + h, e[1]],
              ],
              [0, up, 0],
            );
        });
      }
    }
    kit.both("concrete").walls(span(-10, 14, -7, 7), { from: 259, to: 265 });
    kit.both("lineLampRed").lamp([2, 267, 0], 0.6);
    // The podium of two storeys, with lit shop fronts.
    const podium = (
      [
        [636, 359.8],
        [637.6, 454.9],
        [539.4, 456.4],
        [538.6, 376.5],
        [542, 368.3],
        [551.8, 362],
        [598.3, 369],
        [608, 360.4],
      ] as const
    ).map(([x, z]): P2 => [x - 568, z - 387]);
    kit.both("warmWindow").walls(podium, { from: -5, to: 6, top: false });
    kit.both("curtain").walls(podium, { from: 7, to: 24, top: false });
    for (const y of [6.6, 15, 24.6]) rim(kit, "floodStoneDim", podium, y, 1, 1.2);
    kit.both("roof").flat(podium, 25);
    along(podium, 6, ([x, z], [u, w]) =>
      kit.near("concrete").bar([x + u * 0.3, -5, z + w * 0.3], [x + u * 0.3, 7, z + w * 0.3], 0.5),
    );
  },
};

/* The wheel on the pier: 42 blue gondolas round a lit white wheel, its axle along x. */
const HUB = 31.5;
const RADIUS = 27;
/** Seconds for one turn. */
const TURN = 240;
const around = (r: number, a: number, x = 0): V3 => [x, Math.sin(a) * r, Math.cos(a) * r];

const PAINT = {
  floodSteelWhite: {
    baseColor: [0.74, 0.74, 0.72],
    roughness: 0.5,
    lit: true,
    atNight: true,
    emissive: [0.55, 0.62, 0.75],
  },
  steelBlue: {
    baseColor: [0.03, 0.09, 0.4],
    roughness: 0.35,
    lit: true,
    atNight: true,
    emissive: [0.3, 0.8, 3],
  },
  warmWindow: {
    baseColor: [0.03, 0.035, 0.04],
    roughness: 0.15,
    atNight: true,
    emissive: [2.2, 2.4, 2.8],
  },
  lineLamp: { baseColor: [0.5, 0.5, 0.5], lines: true, atNight: true, emissive: [14, 15, 17] },
  lineLampBlue: { baseColor: [0.2, 0.3, 0.6], lines: true, atNight: true, emissive: [1, 4, 18] },
} satisfies Partial<Record<Stuff, Omit<Material, "layer">>>;

/** The turning part round the origin. */
function wheel(kit: Kit): void {
  const white = kit.near("floodSteelWhite");
  const n = 42;
  for (const x of [-1.4, 1.4]) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      white.bar(around(RADIUS, a, x), around(RADIUS, b, x), 0.5);
      white.bar(around(RADIUS - 3.4, a, x), around(RADIUS - 3.4, b, x), 0.3);
      for (let k = 0; k < 3; k++)
        kit
          .near("lineLamp")
          .lamp(around(RADIUS + 0.4, a + ((b - a) * k) / 3, x * 1.25), 0.2, rank(i * 3 + k, 1.3));
    }
    for (let i = 0; i < 21; i++) {
      const a = (i / 21) * Math.PI * 2;
      white.bar(around(1, a, x * 1.8), around(RADIUS - 3.4, a, x), 0.28);
      white.bar(around(RADIUS - 3.4, a, x), around(RADIUS, a + Math.PI / 21, x), 0.2);
      white.bar(
        around(RADIUS, a + Math.PI / 21, x),
        around(RADIUS - 3.4, a + Math.PI / 10.5, x),
        0.2,
      );
      const stuff = i % 3 === 0 ? "lineLampBlue" : "lineLamp";
      for (let r = 3; r < RADIUS - 3.4; r += 1.7)
        kit.near(stuff).lamp(around(r, a, x + Math.sign(x) * 0.5), 0.14, rank(r, 1.7));
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    white.bar(around(RADIUS, a, -1.4), around(RADIUS, a, 1.4), 0.25);
  }
  white.bar([-3.4, 0, 0], [3.4, 0, 0], 2.6, 2.6, true);
  for (const x of [-3.5, 3.5])
    for (let i = 0; i < 16; i++)
      kit.near("lineLampBlue").lamp(around(2, (i / 16) * Math.PI * 2, x), 0.35);
}

/** A closed gondola that hangs from its pivot. */
function gondola(kit: Kit): void {
  kit.near("warmWindow").box([0, -1.55, 0], [2.3, 1.1, 2.1], false);
  kit.near("steelBlue").box([0, -2.5, 0], [2.5, 0.85, 2.3]);
  kit.near("steelBlue").walls(rect(0, 0, 2.5, 2.3), {
    from: -1.05,
    to: -0.45,
    into: rect(0, 0, 1.4, 1.3),
    bottom: true,
  });
  kit.near("floodSteelWhite").bar([0, -0.5, 0], [0, 0.1, 0], 0.22);
}

function turning(engine: Engine, place: (local: V3) => V3) {
  const transforms = engine.createTransforms(43);
  const put = (make: (kit: Kit) => void, which: number[]) => {
    const kit = new Kit();
    make(kit);
    for (const piece of kit.pieces())
      engine.addBatch({
        mesh: engine.addMesh(piece),
        material: engine.addMaterial({ ...PAINT[piece.stuff as keyof typeof PAINT], layer: -1 }),
        transforms,
        instances: new Uint32Array(which),
      });
  };
  put(wheel, [0]);
  put(
    gondola,
    Array.from({ length: 42 }, (_, i) => i + 1),
  );
  const [x, y, z] = place([0, HUB, 0]);
  const matrices = new Float32Array(43 * 16);
  for (let k = 0; k < 43; k++)
    matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], k * 16);
  return {
    update(_dt: number, time: number) {
      const turned = ((time % TURN) / TURN) * Math.PI * 2;
      const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
      matrices[5] = cos;
      matrices[6] = sin;
      matrices[9] = -sin;
      matrices[10] = cos;
      for (let i = 0; i < 42; i++) {
        const a = (i / 42) * Math.PI * 2 - turned;
        matrices[(i + 1) * 16 + 13] = y + Math.sin(a) * RADIUS;
        matrices[(i + 1) * 16 + 14] = z + Math.cos(a) * RADIUS;
      }
      transforms.write(matrices);
    },
  };
}

export const pierWheel: Model = {
  id: "pier-wheel",
  marks: [18],
  at: [1618, 1.3, -189],
  far: 900,
  build(kit) {
    // Two trestles on both sides that carry the axle, and the platform.
    for (const x of [-4.2, 4.2]) {
      for (const z of [-13, 13])
        kit.both("floodSteelWhite").bar([x * 1.5, 0, z], [x * 0.8, HUB, z * 0.04], 1.1, 1.1, true);
      kit.near("floodSteelWhite").bar([x * 1.2, 15, -6.5], [x * 1.2, 15, 6.5], 0.6);
    }
    kit.both("floodSteelWhite").bar([-4.2, HUB, 0], [4.2, HUB, 0], 1.6, 1.6, true);
    kit.both("concrete").walls(span(-7, 7, -16, 16), { from: -3, to: 0.8 });
    rim(kit, "lampWarm", span(-7, 7, -16, 16), 0.9, 0.3);
  },
  live: turning,
};

/* 1990, granite and glass, chevrons that step up to a turned pyramid. */

/** A block whose north and south faces end in a gable, its edges lit. */
function chevron(kit: Kit, w: number, d: number, from: number, eaves: number, peak: number): void {
  for (const s of [-1, 1]) {
    const z = s * d;
    kit.both("curtainDark").facing(
      [
        [-w, from, z],
        [w, from, z],
        [w, eaves, z],
        [0, peak, z],
        [-w, eaves, z],
      ],
      [0, 0, s],
    );
    kit.both("curtainDark").facing(
      [
        [s * w, from, -d],
        [s * w, from, d],
        [s * w, eaves, d],
        [s * w, eaves, -d],
      ],
      [s, 0, 0],
    );
    kit.both("graniteGrey").facing(
      [
        [s * w, eaves, -d],
        [s * w, eaves, d],
        [0, peak, d],
        [0, peak, -d],
      ],
      [s, 1, 0],
    );
    // White chevrons: along the gable and one below it.
    for (const down of [0, 7]) {
      const path: V3[] = [
        [-w, eaves - down, z + s * 0.5],
        [0, peak - down, z + s * 0.5],
        [w, eaves - down, z + s * 0.5],
      ];
      kit.both(down ? "floodWhite" : "lampWhite").bars(path, 0.5, down ? 0.9 : 1);
    }
    // Granite piers.
    for (let x = -w; x <= w + 0.1; x += (w * 2) / Math.round((w * 2) / 5)) {
      const top = peak - ((peak - eaves) * Math.abs(x)) / w;
      kit.both("graniteGrey").bar([x, from, z], [x, top, z], 1.3, 0.8);
    }
    for (let v = -d; v <= d + 0.1; v += (d * 2) / Math.round((d * 2) / 5))
      kit.near("graniteGrey").bar([s * w, from, v], [s * w, eaves, v], 1.3, 0.8);
  }
}

export const chevronTower: Model = {
  id: "chevron-tower",
  marks: [21],
  at: [354.7, 1.9, 508.6],
  far: 1400,
  build(kit) {
    chevron(kit, 20.3, 27.6, 8, 196, 214);
    chevron(kit, 16.5, 22, 196, 226, 243);
    chevron(kit, 13, 16.5, 226, 250, 266);
    // The pyramid, turned by 45 degrees, and its spire.
    const turned = circle(0, 0, 13.5, 4);
    kit.both("graniteGrey").walls(turned, { from: 250, to: 262 });
    kit.both("floodStoneDim").walls(turned, { from: 262, to: 280, into: circle(0, 0, 1.6, 4) });
    for (const [x, z] of turned)
      kit.both("lampWhite").bar([x, 262, z], [x * 0.12, 280, z * 0.12], 0.5);
    rim(kit, "lampWhite", turned, 262, 0.5);
    kit.both("floodSteelBright").walls(circle(0, 0, 1.2, 4), {
      from: 279,
      to: 303,
      into: circle(0, 0, 0.25, 4),
    });
    kit.both("lineLampRed").lamp([0, 304, 0], 0.7);
    // The tall lobby.
    kit.both("warmWindow").walls(span(-19.4, 19.4, -26.7, 26.7), { from: -5, to: 8 });
    kit.both("graniteGrey").walls(span(-20.7, 20.7, -28, 28), {
      from: 8,
      to: 10,
      bottom: true,
    });
  },
};

/* 1990, red granite under a great glass drum full of light. */
const crowned = (points: readonly P2[]): P2[] => points.map(([x, z]) => [x + 712.5, z - 1392]);

export const litCrown: Model = {
  id: "lit-crown",
  marks: [22],
  at: [-712.5, 5.4, 1392],
  far: 1400,
  build(kit) {
    const main = crowned([
      [-723.1, 1371.8],
      [-702.3, 1371.4],
      [-692.6, 1381],
      [-692.1, 1402.4],
      [-701.5, 1412.6],
      [-722.5, 1412.9],
      [-732.6, 1403],
      [-733.1, 1381.9],
    ]);
    const stone = (plan: P2[], to: number) => {
      kit.both("brickGranite").walls(plan, { from: 9, to, bay: 1.9, storey: 3.9 });
      rim(kit, "floodStoneDim", plan, to, 0.7, 1.4);
      along(plan, 7, ([x, z], [u, w], k) =>
        kit
          .near("brownstone")
          .bar([x + u * 0.1, 9, z + w * 0.1], [x + u * 0.1, to, z + w * 0.1], k % 2 ? 0.7 : 1.1),
      );
    };
    stone(main, 261);
    stone(
      crowned([
        [-692.6, 1381],
        [-702.3, 1371.4],
        [-709.3, 1371.5],
        [-709.5, 1357.6],
        [-693.1, 1357.6],
      ]),
      203,
    );
    stone(
      crowned([
        [-692.1, 1402.4],
        [-691.5, 1426],
        [-708.3, 1426.4],
        [-708.5, 1412.8],
        [-701.5, 1412.6],
      ]),
      203,
    );
    stone(span(3.2, 10.2, -27.4, -20.2), 188);
    stone(span(-3, 4, 20.7, 27.7), 188);
    // The square turrets and their small drums.
    for (const [x, z] of [
      [16, -0.3],
      [-16, 0.3],
      [0, -16.2],
      [0.5, 16.3],
    ] as const) {
      kit.both("brickGranite").walls(rect(x, z, 9, 9), { from: 250, to: 273 });
      rim(kit, "floodStone", rect(x, z, 9, 9), 273, 0.8, 1.6);
      kit.both("lampWindow").walls(circle(x, z, 3.4, 12), { from: 273, to: 282 });
      rim(kit, "floodStone", circle(x, z, 3.6, 12), 282, 0.6, 1);
      for (const [u, v] of circle(x, z, 3.55, 8))
        kit.near("floodStone").bar([u, 273, v], [u, 282, v], 0.35);
    }
    // The great drum.
    kit.both("floodStone").walls(circle(0, 0, 11.5, 24), { from: 260, to: 264 });
    kit.both("lampWindow").walls(circle(0, 0, 9.4, 24), { from: 264, to: 285 });
    for (const [x, z] of circle(0, 0, 9.65, 24))
      kit.both("floodStone").bar([x, 264, z], [x, 285, z], 0.4);
    for (const y of [271, 278]) rim(kit, "floodStone", circle(0, 0, 9.6, 24), y, 0.35);
    kit.both("floodStone").walls(circle(0, 0, 10.3, 24), { from: 285, to: 287 });
    kit.both("lampWindow").walls(circle(0, 0, 6, 16), { from: 287, to: 291 });
    kit.both("floodStone").walls(circle(0, 0, 6.6, 16), { from: 291, to: 292.9 });
    kit.both("lineLampRed").lamp([0, 294, 0], 0.6);
    // The foot: a lit hall under a low roof.
    const foot = crowned([
      [-733.1, 1381.9],
      [-732.6, 1403],
      [-708.3, 1426.4],
      [-692, 1426],
      [-692, 1357.6],
      [-708, 1355],
    ]);
    kit.both("warmWindow").walls(foot, { from: -5, to: 9, top: false });
    rim(kit, "brickGranite", foot, 9.4, 1, 1.2);
    kit.both("roof").flat(foot, 9.9);
    along(foot, 5, ([x, z], [u, w]) =>
      kit
        .near("brownstone")
        .bar([x + u * 0.2, -5, z + w * 0.2], [x + u * 0.2, 9, z + w * 0.2], 0.9),
    );
  },
};

/* The great fountain in the park: a pool, three basins of pink marble, jets. */

/** The pool's edge: four rounded lobes. */
const lobed = (r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2;
    const d = r * (1 + 0.13 * Math.cos(a * 4));
    return [Math.cos(a) * d, Math.sin(a) * d];
  });

/** A basin of pink marble on its foot, water over its rim and lamps under it. */
function basin(kit: Kit, y: number, r: number, foot: number, under: number): void {
  for (const [level, sides] of [
    ["near", 32],
    ["far", 10],
  ] as const) {
    kit[level]("floodOchreDim").lathe(
      [0, 0, 0],
      [
        [under, foot],
        [y - 1.6, foot * 0.7],
        [y - 0.7, r * 0.8],
        [y, r],
        [y + 0.35, r],
        [y + 0.35, r - 0.6],
        [y, r - 0.8],
      ],
      sides,
    );
    kit[level]("floodFall").walls(circle(0, 0, r - 0.7, sides), { from: y - 0.4, to: y + 0.1 });
  }
  for (const [x, z] of circle(0, 0, 1, Math.round(r * 2.5))) {
    // Streams over the rim.
    kit.near("lineFloodWhite").line(
      [
        [x * r, y + 0.3, z * r],
        [x * (r + 0.5), y - 0.6, z * (r + 0.5)],
        [x * (r + 0.7), under + 0.2, z * (r + 0.7)],
      ],
      0.09,
    );
  }
  for (const [x, z] of circle(0, 0, r * 0.78, Math.round(r * 1.6)))
    kit.near("lineLampWarm").lamp([x, y - 0.8, z], 0.2);
}

/** An arc of water from a to b that rises `high`. */
function jet(a: V3, b: V3, high: number): V3[] {
  return Array.from({ length: 9 }, (_, i): V3 => {
    const t = i / 8;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t + high * 4 * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
  });
}

export const fountain: Model = {
  id: "fountain",
  at: [671, 3.5, 1577],
  far: 400,
  build(kit) {
    const edge = lobed(37.5, 64);
    kit.both("floodFallDim").flat(edge, 0.45);
    edge.forEach((a, i) => {
      const b = edge[(i + 1) % edge.length]!;
      kit.both("floodOchreDim").bar([a[0], 0.3, a[1]], [b[0], 0.3, b[1]], 1.3, 1.1, true);
      kit.near("lineLamp").lamp([a[0] * 0.95, 0.6, a[1] * 0.95], 0.22);
      kit.near("lineLampWarm").lamp([(a[0] + b[0]) * 0.46, 0.6, (a[1] + b[1]) * 0.46], 0.2);
    });
    // Lamp posts and paving round it.
    kit.both("concrete").walls(lobed(42.5, 32), { from: -3, to: -0.05 });
    for (const [x, z] of lobed(41.5, 24)) {
      kit.near("black").bar([x, 0, z], [x, 3.6, z], 0.22);
      kit.near("lineLampWarm").lamp([x, 3.9, z], 0.3);
    }
    basin(kit, 2.8, 15.5, 9, 0.4);
    basin(kit, 6, 9, 3.6, 2.8);
    basin(kit, 9.2, 4.6, 1.6, 6);
    kit
      .both("floodOchre")
      .walls(circle(0, 0, 1.3, 8), { from: 9, to: 11.4, into: circle(0, 0, 0.6, 8) });
    // The central jet: a plume of white, with streams that fall back.
    kit
      .both("floodFall")
      .walls(circle(0, 0, 0.35, 8), { from: 11, to: 24, into: circle(0, 0, 0.18, 8) });
    kit
      .both("floodFall")
      .walls(circle(0, 0, 0.3, 6), { from: 24, to: 34, into: circle(0, 0, 0.06, 6) });
    circle(0, 0, 1, 8).forEach(([x, z], i) => {
      const high = 26 + (i % 3) * 5;
      kit.both("lineFloodWhite").line(
        [
          [x * 0.3, 11, z * 0.3],
          [x * 0.8, high, z * 0.8],
          [x * 1.8, high + 1.5, z * 1.8],
          [x * 3, high - 4, z * 3],
          [x * 4, 10, z * 4],
        ],
        0.2,
      );
    });
    kit.both("lineLamp").lamp([0, 11.6, 0], 0.7);
    // Rings of jets falling inwards.
    for (const [x, z] of circle(0, 0, 1, 24)) {
      kit.near("lineFloodWhite").line(jet([x * 31, 0.6, z * 31], [x * 17, 0.6, z * 17], 6.5), 0.07);
    }
    for (const [x, z] of circle(0, 0, 1, 16, 0.1))
      kit.near("lineFloodCream").line(jet([x * 14, 3, z * 14], [x * 6, 3, z * 6], 7), 0.07);
    // Four pairs of sea horses of bronze, spouting.
    for (let q = 0; q < 4; q++)
      for (const side of [-1, 1]) {
        const a = (q / 4) * Math.PI * 2 + Math.PI / 4 + side * 0.14;
        const at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
        kit
          .near("bronze")
          .pipe([at(21, 0.3), at(22.6, 1.1), at(23.2, 2.4), at(22.8, 3.5), at(23.4, 4)], 0.55, 6)
          .pipe([at(23.2, 4), at(25, 3.3)], 0.34, 5)
          .pipe([at(21, 0.6), at(19.4, 1.6), at(19.2, 0.6), at(20.2, 0.5)], 0.3, 5)
          .pipe([at(22.8, 3.8), at(22, 4.7)], 0.14, 4);
        kit
          .near("floodOchreDim")
          .walls(circle(at(22, 0)[0], at(22, 0)[2], 1.6, 8), { from: 0, to: 0.9 });
        kit.near("lineFloodWhite").line(jet(at(25, 3.3), at(31, 0.5), 1.6), 0.16);
        kit.near("lineLampWarm").lamp(at(24.6, 0.7), 0.3);
      }
  },
};

export const LOOP: readonly Model[] = [
  steppedTower,
  slicedTower,
  marbleTower,
  threeStems,
  waveTower,
  pierWheel,
  chevronTower,
  litCrown,
  fountain,
];
