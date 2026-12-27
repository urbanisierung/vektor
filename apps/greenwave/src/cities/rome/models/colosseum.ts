/** The Colosseum, AD 80: the outer ring of 48.5 m still stands on the north side, on the south the second ring, inside the rows of the seats. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { P2, V3 } from "@vektor/shell/shape";
import { archFill, archWall, cornice, type Frame, frame, panel } from "./arches";

type StuffName = Parameters<Kit["near"]>[0];

/** Half axes of the outer and second ring; x the long axis, +z south. */
const OUTER: P2 = [94.5, 79];
const INNER: P2 = [80.5, 65.5];
const BAYS = 80;
/** Angles (from +x towards +z) where the outer ring is broken off; it stands from one to the other through north. */
const ENDS: P2 = [-171, -7];

/** Points of an ellipse at equal ways along it. */
function ring([a, b]: P2): (bay: number) => P2 {
  const n = 2000;
  const way = [0];
  const point = (t: number): P2 => [a * Math.cos(t), b * Math.sin(t)];
  for (let i = 1; i <= n; i++) {
    const [p, q] = [point(((i - 1) / n) * 2 * Math.PI), point((i / n) * 2 * Math.PI)];
    way.push(way[i - 1]! + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  return (bay) => {
    const at = ((((bay / BAYS) % 1) + 1) % 1) * way[n]!;
    let i = way.findIndex((w) => w >= at);
    i = Math.max(1, i);
    const t = i - 1 + (at - way[i - 1]!) / (way[i]! - way[i - 1]!);
    return point((t / n) * 2 * Math.PI);
  };
}

/** A half column against the wall at `x`. */
function halfColumn(kit: Kit, stuff: StuffName, f: Frame, x: number, y0: number, y1: number): void {
  const at = f.at(x, y0);
  const a = Math.atan2(f.n[2], f.n[0]);
  const high = y1 - y0;
  kit.near(stuff).lathe(
    at,
    [
      [0, 0.72],
      [0.5, 0.55],
      [high - 0.7, 0.48],
      [high - 0.1, 0.78],
      [high, 0.78],
    ],
    5,
    [a - Math.PI / 2, a + Math.PI / 2],
  );
}

/** The three storeys below the attic: foot, top, top of the arch, foot of the opening, wall, ornament. */
const STOREYS = [
  { y: [0, 12.3], top: 8.2, sill: 0, wall: "floodStone", pale: "floodCream" },
  { y: [12.3, 24.2], top: 20.4, sill: 13.6, wall: "floodStoneMid", pale: "floodCream" },
  { y: [24.2, 35.6], top: 32, sill: 25.5, wall: "floodStoneMid", pale: "floodStone" },
] as const;

function outerBay(kit: Kit, f: Frame, i: number): void {
  const w = f.long;
  STOREYS.forEach((s, k) => {
    archWall(kit, f, {
      x: [0, w],
      y: [s.y[0], s.y[1]],
      arch: [w / 2, 4.4, s.sill, s.top],
      depth: 2.4,
      wall: s.wall,
      jamb: "floodOchre",
      soffit: "archGlow",
      back: "floodOchreDim",
    });
    halfColumn(kit, s.pale, f, 0, s.y[0] + (k ? 1.3 : 0), s.y[1] - 1.6);
    // Entablature: architrave, a shaded frieze, the cornice.
    cornice(kit, "floodStone", f, [0, w], [s.y[1] - 1.6, s.y[1] - 1], 0.45);
    panel(kit, "floodStoneDim", f, [0, w], [s.y[1] - 1, s.y[1] - 0.55], 0.06);
    cornice(kit, "floodCream", f, [-0.05, w + 0.05], [s.y[1] - 0.55, s.y[1]], 0.95);
    // Parapets in the upper arches, pedestals under the columns.
    if (k) {
      cornice(kit, "floodStone", f, [0, w], [s.y[0], s.y[0] + 0.35], 0.3);
      panel(kit, "floodStoneDim", f, [w / 2 - 2.2, w / 2 + 2.2], [s.sill - 0.3, s.sill], 0.05);
      cornice(kit, "floodStone", f, [-0.75, 0.75], [s.y[0], s.sill], 0.6);
    }
  });
  // Behind the two lower rows of arches: the lit corridor.
  const deep = frame(
    [f.at(0, 0, -5.5)[0], f.at(0, 0, -5.5)[2]],
    [f.at(w, 0, -5.5)[0], f.at(w, 0, -5.5)[2]],
  );
  for (const [y0, y1] of [
    [0, 11],
    [12.3, 23],
  ] as const) {
    panel(kit, "floodStoneDim", deep, [-0.3, deep.long + 0.3], [y0, y1]);
    archFill(kit, "floodOchre", deep, [deep.long / 2, 3.6, y0, y0 + 7], 0.1, 6);
    archFill(kit, "archGlow", deep, [deep.long / 2, 1.9, y0, y0 + 4.6], 0.2, 5);
  }
  // The attic: pilasters, a window in every other bay, three corbels, the masts' sockets, the crown.
  panel(kit, "floodStoneMid", f, [0, w], [35.6, 48.5]);
  panel(kit, "floodStoneDim", f, [0, w], [35.6, 48.5], -1.2, "near", true);
  panel(kit, "floodBrickDim", f, [w / 2 - 0.9, w / 2 + 0.9], [38.8, 41.6], -1.28, "near", true);
  panel(kit, "floodBrickDim", f, [0, w], [35.6, 36.8], -1.28, "near", true);
  cornice(kit, "floodStone", f, [-0.5, 0.5], [36.6, 46.8], 0.35);
  cornice(kit, "floodCream", f, [-0.7, 0.7], [46, 46.8], 0.5);
  cornice(kit, "floodStone", f, [0, w], [35.6, 36.6], 0.4);
  if (i % 2) {
    panel(kit, "floodStone", f, [w / 2 - 1.15, w / 2 + 1.15], [39, 41.5], 0.04);
    panel(kit, "floodStoneDim", f, [w / 2 - 0.85, w / 2 + 0.85], [39.3, 41.2], 0.08);
  } else panel(kit, "floodStone", f, [w / 2 - 1.3, w / 2 + 1.3], [38.6, 42], 0.03);
  for (let c = 1; c <= 3; c++) {
    const x = (c / 4) * w;
    cornice(kit, "floodCream", f, [x - 0.22, x + 0.22], [43.6, 44.3], 0.7);
    panel(kit, "floodStoneDim", f, [x - 0.18, x + 0.18], [46.9, 47.5], 0.05);
  }
  cornice(kit, "floodStone", f, [0, w], [46.8, 47.2], 0.35);
  cornice(kit, "floodCream", f, [-0.05, w + 0.05], [47.6, 48.5], 0.9);
  const top = kit.near("floodStoneMid");
  top.facing(
    [f.at(0, 48.5, 0), f.at(w, 48.5, 0), f.at(w, 48.5, -1.2), f.at(0, 48.5, -1.2)],
    [0, 1, 0],
  );
}

/** How high the broken top of the second ring still is. */
const height = (n: number): number =>
  22.4 +
  Math.max(0, 5.2 + 3 * Math.sin(n * 0.23) + 1.6 * Math.sin(n * 0.71 + 1) + ((n * 13) % 5) * 0.25);

/** The second ring: two storeys of brick and travertine arches, over them a broken third. */
function innerBay(kit: Kit, f: Frame, i: number, south: boolean): void {
  const w = f.long;
  const storeys = [
    [0, 11.6, 0, 8, "floodStoneMid"],
    [11.6, 22, 13, 19, "floodStoneMid"],
  ] as const;
  for (const [y0, y1, sill, top, wall] of storeys) {
    archWall(kit, f, {
      x: [0, w],
      y: [y0, y1],
      arch: [w / 2, 3.7, sill, top],
      depth: 2,
      wall,
      jamb: "floodOchre",
      soffit: "archGlow",
      back: "floodBrickDim",
      steps: 6,
    });
    cornice(kit, "floodStone", f, [0, w], [y1 - 0.7, y1], 0.5);
    if (south) cornice(kit, "floodStone", f, [-0.55, 0.55], [y0, y1 - 0.7], 0.4);
  }
  if (!south) return;
  // The lit vaults behind.
  const a = f.at(0, 0, -4.5);
  const b = f.at(w, 0, -4.5);
  const deep = frame([a[0], a[2]], [b[0], b[2]]);
  for (const y of [0, 11.6]) {
    panel(kit, "floodStoneDim", deep, [-0.2, deep.long + 0.2], [y, y + 10.4]);
    archFill(kit, "floodOchre", deep, [deep.long / 2, 3, y, y + 6.6], 0.1, 5);
    archFill(kit, "archGlow", deep, [deep.long / 2, 1.5, y, y + 4], 0.2, 4);
  }
  // The broken top: long waves of what still stands, ragged at the edge, with small square windows in the high parts.
  const [l, r] = [height(i), height(i + 1)];
  for (const [stuff, d, out] of [
    ["floodStoneMid", 0, f.n],
    ["floodBrickDim", -1, [-f.n[0], 0, -f.n[2]]],
  ] as const)
    kit
      .near(stuff)
      .facing(
        [
          f.at(0, 22, d),
          f.at(w, 22, d),
          f.at(w, r, d),
          f.at(w / 2, (l + r) / 2 + 0.7, d),
          f.at(0, l, d),
        ],
        out,
      );
  kit
    .near("floodStoneMid")
    .bars([f.at(0, l, 0), f.at(w / 2, (l + r) / 2 + 0.7, 0), f.at(w, r, 0)], 0.5, 0.35);
  if (Math.min(l, r) > 26) {
    if (i % 2) panel(kit, "floodStoneDim", f, [w / 2 - 0.75, w / 2 + 0.75], [23.5, 25.2], 0.05);
    else panel(kit, "warmWindow", f, [w / 2 - 0.45, w / 2 + 0.45], [23.8, 24.9], 0.05);
  }
}

/** The arena's floor at its rim. */
const floor = (n: number): V3 => [
  44 * Math.cos((n / 32) * 6.283),
  0.4,
  28 * Math.sin((n / 32) * 6.283),
];

/** With x east and z south, a frame from the lesser angle to the greater looks outwards. */
const bay = (at: (i: number) => P2, i: number): Frame => frame(at(i), at(i + 1));

/** Rows of seats in ruin: sloping rings with their walls, lit from the arena. */
function seats(kit: Kit): void {
  const rows = [
    { r: [72, 57], y: 17 },
    { r: [63, 48.5], y: 12 },
    { r: [54, 40], y: 7.5 },
    { r: [46, 30], y: 3.5 },
  ] as const;
  const at = (k: number, i: number, y: number): V3 => {
    const t = (i / 48) * Math.PI * 2;
    return [rows[k]!.r[0] * Math.cos(t), y, rows[k]!.r[1] * Math.sin(t)];
  };
  for (let k = 0; k < rows.length; k++)
    for (let i = 0; i < 48; i++) {
      const { y } = rows[k]!;
      const inwards: V3 = [
        -Math.cos(((i + 0.5) / 48) * 6.283),
        0.6,
        -Math.sin(((i + 0.5) / 48) * 6.283),
      ];
      // The wall of this row towards the arena, and the slope up to the next.
      const low = k === 3 ? -1 : rows[k + 1]!.y + 1.2;
      kit
        .near(k % 2 ? "floodOchreDim" : "floodStoneMid")
        .facing([at(k, i, y - 1.6), at(k, i + 1, y - 1.6), at(k, i + 1, y), at(k, i, y)], inwards);
      kit
        .near("floodStoneDim")
        .facing(
          [
            at(k, i, y - 1.6),
            at(k, i + 1, y - 1.6),
            at(k === 3 ? k : k + 1, i + 1, low),
            at(k === 3 ? k : k + 1, i, low),
          ],
          [inwards[0], 2, inwards[2]],
        );
      if (i % 2 === 0 && k < 3)
        kit
          .near("floodBrickDim")
          .bar(at(k, i, y + 0.2), at(k + 1, i, rows[k + 1]!.y + 0.2), 1, 1.4);
    }
}

export const colosseum: Model = {
  id: "colosseum",
  marks: [1],
  at: [1020.3, 21.4, 645.5],
  bearing: 20,
  far: 1100,
  build(kit) {
    const outer = ring(OUTER);
    const inner = ring(INNER);
    // Bay numbers of the broken ends: the way along the ellipse to their angle.
    const bayAt = (deg: number): number => {
      const t = (deg * Math.PI) / 180;
      let best = 0;
      let least = 1e9;
      for (let i = -BAYS; i <= 0; i += 0.1) {
        const p = outer(i);
        const d = Math.abs(Math.atan2(p[1] / OUTER[1], p[0] / OUTER[0]) - t);
        if (d < least) [best, least] = [i, d];
      }
      return best;
    };
    const first = Math.round(bayAt(ENDS[0]));
    const last = Math.round(bayAt(ENDS[1]));
    for (let i = first; i < last; i++) outerBay(kit, bay(outer, i), i + BAYS);
    for (let i = first; i <= last; i++) {
      // The column that closes the last bay is only needed there.
      if (i === last)
        for (const s of STOREYS)
          halfColumn(kit, s.pale, bay(outer, i), 0, s.y[0] + 1.3, s.y[1] - 1.6);
    }
    for (let i = 0; i < BAYS; i++) {
      const f = bay(inner, i);
      const mid = f.at(f.long / 2, 0);
      // South of the broken ends the second ring is the front.
      const open = i - BAYS < first - 1 || i - BAYS > last;
      innerBay(kit, f, i, open || mid[2] > 30);
    }
    // The buttresses of brick that hold the broken ends: the eastern a great sloping wedge (1806), the western steps with arches (1826).
    for (const [from, dir, stepped] of [
      [last, 1, false],
      [first, -1, true],
    ] as const) {
      const p = outer(from);
      const q = outer(from + dir * 2.6);
      // Its frame looks outwards either way.
      const f = dir > 0 ? frame(p, q) : frame(q, p);
      const x = (s: number): number => (dir > 0 ? s : f.long - s);
      if (stepped) {
        const step = f.long / 3;
        for (let k = 0; k < 3; k++) {
          const span: P2 = [
            Math.min(x(k * step), x((k + 1) * step)),
            Math.max(x(k * step), x((k + 1) * step)),
          ];
          for (let s = 0; s < 3 - k; s++) {
            const y0 = STOREYS[s]!.y[0];
            const y1 = s === 2 - k ? STOREYS[s]!.y[1] - 1.5 * k : STOREYS[s]!.y[1];
            archWall(kit, f, {
              x: span,
              y: [y0, y1],
              arch: [(span[0] + span[1]) / 2, 3.4, y0 + (s ? 1.2 : 0), y0 + 7.4 - k],
              depth: 3,
              wall: "floodBrick",
              jamb: "floodBrickDim",
              soffit: "floodOchre",
              back: "floodBrickDim",
              steps: 6,
            });
            cornice(kit, "floodStone", f, span, [y1 - 0.6, y1], 0.35);
          }
        }
      } else {
        const slope: P2[] = [
          [0, 0],
          [f.long, 0],
          [f.long, 6],
          [f.long * 0.62, 17],
          [0, 46],
        ];
        const points = slope.map(([s, y]) => f.at(x(s), y, 0.2));
        kit.near("floodBrick").facing(points, f.n);
        kit.near("floodBrickDim").facing(
          slope.map(([s, y]) => f.at(x(s), y, -3)),
          [-f.n[0], 0, -f.n[2]],
        );
        for (let i = 1; i < slope.length; i++) {
          const [a, b] = [slope[i]!, slope[(i + 1) % slope.length]!];
          kit
            .near("floodStoneMid")
            .facing(
              [
                f.at(x(a[0]), a[1], 0.2),
                f.at(x(b[0]), b[1], 0.2),
                f.at(x(b[0]), b[1], -3),
                f.at(x(a[0]), a[1], -3),
              ],
              [f.u[0] * dir, 1, f.u[2] * dir],
            );
        }
        for (const [y, s] of [
          [9, 0.88],
          [19, 0.55],
          [30, 0.34],
        ] as const)
          panel(
            kit,
            "floodBrickDim",
            f,
            [Math.min(x(0.3), x(f.long * s)), Math.max(x(0.3), x(f.long * s))],
            [y, y + 0.6],
            0.3,
          );
      }
      kit.far("floodBrick").bar(f.at(x(0), 30, -1), f.at(x(f.long), 3, -1), 3, 6, true);
    }
    // What is left of the outer piers on the south: stumps of travertine.
    for (let i = 2; i < BAYS; i += 1) {
      const k = i - BAYS;
      if (k >= first - 3 && k <= last + 2) continue;
      const p = outer(i);
      kit.near("floodStoneMid").box([p[0], 0.4, p[1]], [1.6, 0.8, 1.6], false);
    }
    seats(kit);
    // A warm floor under it all, so that the arches do not look into a hole.
    for (let i = 0; i < 32; i++) {
      kit.near("floodStoneDim").facing([[0, 0.4, 0], floor(i + 1), floor(i)], [0, 1, 0]);
    }
    // From afar: walls of two bays at a time with their dark and glowing arches.
    for (let i = first; i < last; i += 2) {
      const f = frame(outer(i), outer(Math.min(last, i + 2)));
      panel(kit, "floodStoneMid", f, [0, f.long], [0, 48.5], 0, "far");
      panel(kit, "floodStoneDim", f, [0, f.long], [0, 48.5], -1, "far", true);
      for (const y of [1, 13.6, 25.5])
        for (const x of [0.27, 0.73])
          panel(kit, "archGlow", f, [f.long * x - 1.7, f.long * x + 1.7], [y, y + 6], 0.1, "far");
      for (const y of [11.5, 23.4, 35, 47.6])
        panel(kit, "floodCream", f, [0, f.long], [y, y + 0.9], 0.15, "far");
    }
    for (let i = 0; i < BAYS; i += 4) {
      const f = frame(inner(i), inner(i + 4));
      panel(kit, "floodBrick", f, [0, f.long], [0, 27], 0, "far");
      panel(kit, "floodBrickDim", f, [0, f.long], [0, 27], -1, "far", true);
      for (const y of [1, 12.6])
        for (const x of [0.2, 0.5, 0.8])
          panel(kit, "floodOchre", f, [f.long * x - 1.8, f.long * x + 1.8], [y, y + 6], 0.1, "far");
    }
  },
};
