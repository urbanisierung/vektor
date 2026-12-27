/** The towers along the Chicago River, seen from Wacker Drive and the Michigan Avenue bridge. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { circle, type P2, rect } from "@vektor/shell/shape";

type Stuff = Parameters<Kit["near"]>[0];
type Level = "near" | "far" | "both";

/** Outlines are given as on the map; a model draws around (x, z). */
const local = (x: number, z: number, points: readonly P2[]): P2[] =>
  points.map(([a, b]): P2 => [a - x, b - z]);
const grown = (outline: readonly P2[], by: number): P2[] => {
  const x = outline.reduce((s, p) => s + p[0], 0) / outline.length;
  const z = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  return outline.map(([a, b]): P2 => {
    const d = Math.hypot(a - x, b - z) || 1;
    return [a + ((a - x) / d) * by, b + ((b - z) / d) * by];
  });
};
/** A band round an outline, a little proud of it. */
function band(
  kit: Kit,
  stuff: Stuff,
  o: readonly P2[],
  from: number,
  to: number,
  out = 0.4,
  level: Level = "near",
): void {
  kit[level](stuff).walls(grown(o, out), { from, to, top: false });
}
/** A closed thin line round an outline. */
function ring(kit: Kit, stuff: Stuff, o: readonly P2[], y: number, radius: number): void {
  kit.near(stuff).line(
    [...o, o[0]!].map(([x, z]): V3 => [x, y, z]),
    radius,
  );
}
/** Places along the wall from a to b, about `gap` apart, pushed `out` to the right of the way. */
function along(a: P2, b: P2, gap: number, out = 0): P2[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(long / gap));
  const [nx, nz] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
  return Array.from({ length: n + 1 }, (_, i): P2 => [
    a[0] + ((b[0] - a[0]) * i) / n + nx * out,
    a[1] + ((b[1] - a[1]) * i) / n + nz * out,
  ]);
}
const chance = (i: number, k: number): number =>
  Math.abs(Math.sin(i * 12.99 + k * 78.23) * 43758.5) % 1;
const dome = (r: number, high: number): P2[] =>
  [0, 0.25, 0.5, 0.72, 0.88, 1].map((t): P2 => [t * high, r * Math.cos((t * Math.PI) / 2) + 0.15]);

/* ---------- 1964: two round towers, parking below, petals of balconies above. ---------- */

const PETALS = 16;
/** The scalloped edge of one floor. */
const scallop = (x: number, z: number, r: number, bulge: number): P2[] =>
  Array.from({ length: PETALS * 3 }, (_, i): P2 => {
    const a = (i / (PETALS * 3)) * Math.PI * 2;
    const d = r + (i % 3 ? bulge : 0);
    return [x + Math.cos(a) * d, z + Math.sin(a) * d];
  });

function corncob(kit: Kit, x: number, z: number, seed: number): void {
  const edge = scallop(x, z, 14.6, 2.3);
  const glassAt = circle(x, z, 13, 24);
  // The core inside and on top.
  kit.both("concrete").walls(circle(x, z, 5.2, 16), { from: -4, to: 179 });
  kit.near("concrete").walls(circle(x, z, 6, 16), { from: 175.5, to: 176.5 });
  kit.near("lampRed").box([x, 179.4, z], [0.6, 0.8, 0.6]);
  // Columns that carry the slabs, from the water to the roof.
  for (const [a, b] of circle(x, z, 13.6, PETALS))
    kit.near("concrete").bar([a, -4, b], [a, 168, b], 0.55, 0.55);
  // Nineteen floors of an open spiral ramp.
  for (let k = 0; k < 19; k++) {
    const y = 6 + k * 2.6;
    kit.near("floodStoneDim").walls(edge, { from: y, to: y + 0.55, top: false });
    kit.near("concrete").flat(edge, y, false, [circle(x, z, 6, PETALS)]);
    kit.near("steelGrey").walls(edge, { from: y + 1.2, to: y + 1.32, top: false });
    circle(x, z, 14.9, PETALS, ((k % 4) * Math.PI) / 32 + 0.2).forEach(([a, b], i) => {
      const luck = chance(i + seed, k);
      if (luck < 0.3) kit.near("lineLampWarm").lamp([a, y + 2.3, b], 0.14);
      // A car's end at the edge.
      if (luck > 0.5) {
        const turn = Math.atan2(b - z, a - x);
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const at = (out: number, side: number): P2 => [
          a + c * out - s * side,
          b + s * out + c * side,
        ];
        const paint = (["white", "steelDark", "red", "steelBlue", "steelGrey"] as const)[
          Math.floor(luck * 97) % 5
        ]!;
        kit.near(paint).walls([at(0.2, -0.9), at(0.2, 0.9), at(-2, 0.9), at(-2, -0.9)], {
          from: y + 0.75,
          to: y + 1.55,
        });
        if (i % 2) kit.near("lampRed").box([a + c * 0.3, y + 1.2, b + s * 0.3], [0.25, 0.18, 0.25]);
      }
    });
  }
  // The gap: an empty floor with light round the core.
  kit.both("floodStone").walls(circle(x, z, 8, 16), { from: 55.6, to: 59, top: false });
  // Forty floors of flats.
  for (let k = 0; k <= 40; k++) {
    const y = 59 + k * 2.725;
    kit.near("floodStoneMid").walls(edge, { from: y, to: y + 0.42, top: false });
    kit.near("floodStoneDim").flat(edge, y, false, [glassAt]);
    if (k === 40) break;
    kit.near("steelGrey").walls(edge, { from: y + 1.3, to: y + 1.42, top: false });
    glassAt.forEach((a, i) => {
      const b = glassAt[(i + 1) % glassAt.length]!;
      const luck = chance(i + seed, k + 3);
      const stuff = luck < 0.36 ? "warmWindow" : luck < 0.44 ? "leadedAmber" : "glass";
      kit.near(stuff).face([
        [b[0], y + 0.42, b[1]],
        [a[0], y + 0.42, a[1]],
        [a[0], y + 2.725, a[1]],
        [b[0], y + 2.725, b[1]],
      ]);
    });
  }
  kit.near("roof").flat(edge, 168.42);
  // Far: the same in a few rings.
  kit.far("deco").walls(circle(x, z, 15.6, 16), { from: 59, to: 169, bay: 3, storey: 2.725 });
  for (let y = 62; y < 169; y += 10.9)
    kit.far("floodStoneDim").walls(circle(x, z, 16.2, 16), { from: y, to: y + 0.9, top: false });
  for (let k = 0; k < 19; k += 2)
    kit.far("floodStoneDim").walls(circle(x, z, 16, 16), { from: 6 + k * 2.6, to: 7 + k * 2.6 });
}

const roundTowers: Model = {
  id: "round-towers",
  marks: [5],
  at: [-150, 1.2, 213],
  far: 900,
  build(kit) {
    corncob(kit, -27.2, 13.8, 1);
    corncob(kit, 26.9, -14, 7);
    // The platform on the river, with a lit restaurant at the water.
    const deck = local(-150, 213, [
      [-197, 205],
      [-152, 188],
      [-104, 188],
      [-102, 232],
      [-150, 248],
      [-197, 248],
    ]);
    kit.both("concrete").walls(deck, { from: -9, to: -2 });
    kit.both("concrete").walls(grown(deck, 0.8), { from: 4.2, to: 5.4, bottom: true });
    const front: readonly P2[] = [deck[5]!, deck[4]!, deck[3]!];
    for (let i = 1; i < front.length; i++) {
      const [a, b] = [front[i - 1]!, front[i]!];
      kit.both("warmWindow").face([
        [a[0], -2, a[1]],
        [b[0], -2, b[1]],
        [b[0], 4.2, b[1]],
        [a[0], 4.2, a[1]],
      ]);
      for (const [px, pz] of along(a, b, 4, -0.2))
        kit.near("steelDark").bar([px, -2, pz], [px, 4.2, pz], 0.35, 0.35);
      for (const [px, pz] of along(a, b, 3, -1.2))
        kit.near("lineLampWarm").lamp([px, 5.7, pz], 0.14);
    }
  },
};

/* ---------- 1973: the black slab of steel and bronze glass. ---------- */

const steelBox: Model = {
  id: "steel-box",
  marks: [6],
  at: [-49.4, 1.9, 149.4],
  far: 1000,
  build(kit) {
    const o = local(-49.4, 149.4, [
      [-32.1, 107.4],
      [-29.4, 190.5],
      [-66.8, 191.4],
      [-69.3, 108.3],
    ]);
    const inner = grown(o, -5.5);
    kit.both("black").walls(o, { from: -6, to: 0.3 });
    kit.both("warmWindow").walls(inner, { from: 0.3, to: 11, top: false });
    kit.both("black").flat(o, 11, false);
    kit.both("curtainDark").walls(o, { from: 11, to: 208, top: false, bay: 1.6, storey: 3.9 });
    for (const y of [11, 101, 205.5])
      kit.both("steelDark").walls(grown(o, 0.3), { from: y, to: y + 6.3 });
    o.forEach((a, i) => {
      const b = o[(i + 1) % o.length]!;
      // Columns round the lobby, and the I beams up the whole front.
      for (const [x, z] of along(a, b, 9.2, outward(o, i) * 0.8))
        kit.near("steelDark").bar([x, 0, z], [x, 11, z], 0.85, 0.85);
      for (const [x, z] of along(a, b, 1.6, -outward(o, i) * 0.45))
        kit.near("lineDark").line(
          [
            [x, 11, z],
            [x, 211.8, z],
          ],
          0.11,
        );
      for (const [x, z] of along(a, b, 2.4, outward(o, i) * 5.3))
        kit.near("lineDark").line(
          [
            [x, 0.3, z],
            [x, 11, z],
          ],
          0.07,
        );
    });
  },
};

/** 1 if `along`'s right hand side of wall i is inside the outline, else -1. */
function outward(o: readonly P2[], i: number): number {
  const [a, b] = [o[i]!, o[(i + 1) % o.length]!];
  const x = o.reduce((s, p) => s + p[0], 0) / o.length;
  const z = o.reduce((s, p) => s + p[1], 0) / o.length;
  return (b[1] - a[1]) * (x - a[0]) - (b[0] - a[0]) * (z - a[1]) > 0 ? 1 : -1;
}

/* ---------- 2009: stainless steel and blue glass, three setbacks and a spire. ---------- */

const riverTower: Model = {
  id: "river-tower",
  marks: [7],
  at: [45, 1.3, 125],
  far: 1400,
  build(kit) {
    const tiers: readonly { from: number; to: number; o: readonly P2[] }[] = [
      {
        from: -5,
        to: 60,
        o: [
          [59.6, 140.5],
          [70.6, 128.9],
          [70.3, 115.9],
          [68.3, 114.5],
          [68, 100.5],
          [66.5, 95.4],
          [60.8, 91.4],
          [55.1, 90.9],
          [48.9, 93.6],
          [39.1, 102.3],
          [61.4, 80],
          [68.9, 77.4],
          [76.3, 79.9],
          [80.9, 85.9],
          [81.6, 102.4],
          [83.4, 103.8],
          [83.5, 120],
          [59, 148],
          [40, 167],
          [30, 173],
          [18.6, 172.8],
          [9.8, 166.5],
          [8, 148.6],
          [6.5, 132],
          [36.5, 103],
          [48.9, 110],
        ],
      },
      {
        from: 60,
        to: 120,
        o: [
          [26.4, 171.6],
          [18.6, 172.8],
          [13.3, 170.6],
          [9.8, 166.5],
          [8.4, 161.9],
          [8, 148.6],
          [6.9, 147.4],
          [6.5, 132],
          [36.5, 103],
          [39.1, 102.3],
          [48.9, 93.6],
          [55.1, 90.9],
          [58, 90.8],
          [63.4, 92.5],
          [66.5, 95.4],
          [67.6, 97.6],
          [68.3, 114.5],
          [70.3, 115.9],
          [70.6, 128.9],
          [59.8, 138.8],
        ],
      },
      {
        from: 120,
        to: 200,
        o: [
          [38, 157.1],
          [34.5, 158.4],
          [30.6, 158.3],
          [25.4, 156.3],
          [22.3, 151.8],
          [21.6, 148.4],
          [21.4, 137],
          [20.5, 135.6],
          [20.3, 123.8],
          [33.1, 111.3],
          [34.8, 106.1],
          [48.9, 93.6],
          [55.1, 90.9],
          [60.8, 91.4],
          [65.3, 94],
          [67.6, 97.6],
          [68.3, 114.5],
          [70.3, 115.9],
          [70.6, 128.9],
          [56.9, 141.4],
          [53.8, 141.9],
        ],
      },
      {
        from: 200,
        to: 345,
        o: [
          [38.1, 106.5],
          [44.9, 105.1],
          [50.8, 107.8],
          [54.3, 112.9],
          [54.8, 115.9],
          [54.6, 126.3],
          [56.8, 128.6],
          [56.5, 139.3],
          [38, 157.1],
          [34.5, 158.4],
          [30.6, 158.3],
          [25.4, 156.3],
          [22.3, 151.8],
          [21.6, 148.4],
          [21.4, 137],
          [20.5, 135.6],
          [20.3, 123.8],
          [33.1, 111.3],
          [34.8, 106.1],
        ],
      },
      {
        from: 345,
        to: 359,
        o: [
          [53.5, 116.3],
          [51.1, 122.9],
          [40.9, 132.4],
          [37.6, 133.1],
          [34.9, 131.4],
          [34, 129.4],
          [34, 114.8],
          [35.9, 110],
          [40.1, 107.4],
          [45.5, 106.9],
          [50.4, 109.1],
        ],
      },
    ];
    kit
      .near("warmWindow")
      .walls(grown(local(45, 125, tiers[0]!.o), 0.15), { from: 0, to: 11, top: false });
    for (const { from, to, o } of tiers) {
      const p = local(45, 125, o);
      kit.both("curtainBlue").walls(p, { from, to, bay: 1.7, storey: 4.1 });
      // Fins of bright steel, every second floor.
      for (let y = Math.max(from, 3) + 8.2; y < to - 2; y += 8.2)
        ring(kit, "linePale", grown(p, 0.3), y, 0.2);
      band(kit, "floodSteel", p, to - 4.5, to, 0.5, "both");
      band(kit, "lampWhite", p, to - 4.9, to - 4.6, 0.55);
      p.forEach(([x, z], i) => {
        if (i % 3 === 0)
          kit.near("linePale").line(
            [
              [x, Math.max(from, 0), z],
              [x, to, z],
            ],
            0.18,
          );
      });
    }
    // The spire.
    kit.both("floodSteelBright").lathe(
      [1.8, 0, -11.3],
      [
        [357, 2.6],
        [380, 1.7],
        [381, 1.3],
        [400, 0.95],
        [401, 0.7],
        [423, 0.12],
      ],
      8,
    );
    for (const y of [360, 380, 400, 423])
      kit.both("lineLamp").lamp([1.8, y, -11.3], y > 420 ? 0.7 : 0.4);
  },
};

/* ---------- 1930: the huge hall of limestone across the river. ---------- */

/** Upright piers on a wall, lit from below: bright low down, faint on top. */
function piers(kit: Kit, a: P2, b: P2, gap: number, from: number, to: number, wide = 0.9): void {
  const h = to - from;
  for (const [x, z] of along(a, b, gap)) {
    kit.near("floodStone").bar([x, from, z], [x, from + h * 0.16, z], wide * 1.25, wide * 1.25);
    kit.near("floodStoneMid").bar([x, from + h * 0.16, z], [x, from + h * 0.34, z], wide, wide);
    kit.near("floodStoneDim").bar([x, from + h * 0.34, z], [x, from + h * 0.86, z], wide, wide);
    kit.near("floodStoneMid").bar([x, from + h * 0.86, z], [x, to + 1.6, z], wide, wide, true);
  }
}

const inHall = (p: readonly P2[]): P2[] => local(-690, 170, p);

const merchandiseHall: Model = {
  id: "merchandise-hall",
  marks: [13],
  at: [-690, 1.6, 170],
  far: 900,
  build(kit) {
    const block = inHall([
      [-804, 116],
      [-601, 113],
      [-593, 124],
      [-593, 199],
      [-605, 211.5],
      [-757, 212.8],
      [-770, 208],
      [-813, 128],
    ]);
    const stone = (o: readonly P2[], from: number, to: number, level: Level = "both") =>
      kit[level]("decoCream").walls(o, { from, to, bay: 2.3, storey: 4.1 });
    stone(block, -6, 78);
    band(kit, "floodStone", block, 0, 2, 0.5, "both");
    band(kit, "floodStoneMid", block, 9.5, 11, 0.7, "both");
    band(kit, "floodStoneDim", block, 62, 63.2, 0.6);
    band(kit, "floodStone", block, 76.4, 79.6, 0.8, "both");
    // Shop windows along the river, and the piers of the fronts.
    for (const i of [2, 3, 4, 5, 6]) {
      const [a, b] = [block[i + 1 < block.length ? i : i]!, block[(i + 1) % block.length]!];
      // Walking the outline this way, its outside is at the left of the way.
      const out = -outward(block, i);
      const [p, q] = along(a, b, 1e4, out * 0.25) as [P2, P2];
      kit.near("warmWindow").facing(
        [
          [p[0], 2.3, p[1]],
          [q[0], 2.3, q[1]],
          [q[0], 9, q[1]],
          [p[0], 9, p[1]],
        ],
        [0, 0, 1],
      );
      piers(kit, p, q, 6.9, 0, 78);
    }
    // Pavilions at the four corners of the front, stepped back.
    for (const [x, z, w] of [
      [-601, 203, 19],
      [-759, 204, 19],
      [-602, 123, 17],
      [-796, 126, 17],
    ] as const) {
      const o = inHall(rect(x, z, w, w));
      stone(o, 60, 87);
      band(kit, "floodStone", o, 84.8, 87.6, 0.6, "both");
      const top = inHall(rect(x, z, w - 6, w - 6));
      stone(top, 87, 92.5);
      band(kit, "floodStoneMid", top, 91, 93.3, 0.5, "both");
      for (let i = 0; i < 4; i++) {
        const [p, q] = along(o[i]!, o[(i + 1) % 4]!, 1e4) as [P2, P2];
        piers(kit, p, q, w / 3, 0, 87, 1);
      }
    }
    // The tower in the middle of the river front.
    const mid = inHall(rect(-683.3, 195, 33, 37));
    stone(mid, 70, 96);
    band(kit, "floodStone", mid, 78, 80, 0.7);
    band(kit, "floodStone", mid, 93.5, 97, 0.8, "both");
    const cap = inHall(rect(-683.3, 195, 24, 28));
    stone(cap, 96, 102);
    band(kit, "floodStone", cap, 101, 104.5, 0.6, "both");
    kit.both("roof").flat(cap, 104);
    for (let i = 0; i < 4; i++) {
      const [p, q] = along(mid[i]!, mid[(i + 1) % 4]!, 1e4) as [P2, P2];
      piers(kit, p, q, 5.6, 79, 96, 1.2);
    }
    const [p, q] = [mid[2]!, mid[3]!];
    piers(kit, [p[0], p[1] + 0.3], [q[0], q[1] + 0.3], 6.6, 0, 80, 1.6);
    // Floodlights at the foot.
    for (const [x, z] of along(block[5]!, block[4]!, 7, 0))
      kit.near("lineLampWarm").lamp([x, 1.2, z + 1.8], 0.2);
  },
};

/* ---------- 1926: white terra-cotta, four little domes and a great one. ---------- */

const domedTower: Model = {
  id: "domed-tower",
  marks: [15],
  at: [17, 6.1, 385.7],
  far: 1000,
  build(kit) {
    const o = local(17, 385.7, [
      [-8.3, 363.8],
      [41.9, 363.5],
      [42.8, 407.4],
      [-8, 407.8],
    ]);
    kit.both("floodCream").walls(o, { from: -8, to: 1, top: false });
    kit.both("warmWindow").walls(grown(o, -0.3), { from: 1, to: 9, top: false });
    kit.both("decoWhite").walls(o, { from: 9, to: 98, bay: 1.9, storey: 3.7 });
    for (const [y, h, stuff] of [
      [8.4, 1.6, "floodCream"],
      [20, 0.9, "floodStoneMid"],
      [76, 1.2, "floodStoneMid"],
      [90, 0.8, "floodStone"],
      [97, 2, "floodCream"],
    ] as const)
      band(kit, stuff, o, y, y + h, 0.7, "both");
    o.forEach((a, i) => {
      const b = o[(i + 1) % 4]!;
      for (const [x, z] of along(a, b, 5.6)) {
        kit.near("floodStone").bar([x, 0, z], [x, 8.4, z], 1.2, 1.2);
        kit.near("floodStoneDim").bar([x, 9, z], [x, 76, z], 0.6, 0.6);
        kit.near("floodCream").bar([x, 77, z], [x, 97, z], 0.7, 0.7);
      }
      for (const [x, z] of along(a, b, 2.8))
        kit.near("floodCream").box([x, 99.8, z], [0.5, 1.8, 0.5]);
    });
    // A little temple with a dome on each corner.
    for (const [x, z] of o) {
      const [cx, cz] = [x * 0.82, z * 0.8];
      kit.both("warmWindow").walls(circle(cx, cz, 2.6, 8), { from: 99, to: 106, top: false });
      for (const [a, b] of circle(cx, cz, 3.7, 8, 0.39))
        kit.near("floodCream").bar([a, 99, b], [a, 106, b], 0.55, 0.55);
      kit.both("floodCream").walls(circle(cx, cz, 4.4, 8), { from: 106, to: 107.4, bottom: true });
      kit.both("floodCream").lathe([cx, 107.4, cz], dome(3.7, 5), 10);
      kit.near("lineLampWarm").lamp([cx, 113.2, cz], 0.35);
    }
    // The square tower above, and the belvedere under its dome.
    const t = rect(-0.8, 0.3, 22, 24);
    kit.both("decoWhite").walls(t, { from: 98, to: 132, bay: 1.9, storey: 3.7 });
    band(kit, "floodCream", t, 114, 115.2, 0.6);
    band(kit, "floodCream", t, 130, 133.5, 1, "both");
    t.forEach((a, i) => {
      for (const [x, z] of along(a, t[(i + 1) % 4]!, 4.4))
        kit.near("floodStoneMid").bar([x, 98, z], [x, 135, z], 0.9, 0.9, true);
    });
    kit.both("warmWindow").walls(circle(-0.8, 0.3, 6.4, 12), { from: 133, to: 145, top: false });
    for (const [a, b] of circle(-0.8, 0.3, 9, 12))
      kit.near("floodCream").bar([a, 133, b], [a, 144, b], 0.9, 0.9);
    kit.far("floodStone").walls(circle(-0.8, 0.3, 8.6, 8), { from: 133, to: 145 });
    kit.both("floodCream").walls(circle(-0.8, 0.3, 10, 12), { from: 144, to: 146.5, bottom: true });
    kit.both("floodStone").lathe([-0.8, 146.5, 0.3], dome(8.2, 10), 16);
    for (const [a, b] of circle(-0.8, 0.3, 8.4, 8))
      kit.near("lineFloodCream").line(
        dome(8.3, 10.1).map(([y, r]): V3 => [
          -0.8 + ((a + 0.8) * r) / 8.4,
          146.5 + y,
          0.3 + ((b - 0.3) * r) / 8.4,
        ]),
        0.15,
      );
    kit.both("warmWindow").walls(circle(-0.8, 0.3, 1.6, 8), { from: 156, to: 160 });
    kit.both("floodCream").lathe([-0.8, 160, 0.3], dome(2, 2.4), 8);
    kit.both("lineLamp").lamp([-0.8, 163, 0.3], 0.5);
  },
};

/* ---------- 1923: a curved front at the bridge, columns, and a round temple on the roof. ---------- */

const cupolaTower: Model = {
  id: "cupola-tower",
  marks: [16],
  at: [161, 3.5, 228],
  far: 1000,
  build(kit) {
    const [a, b]: [P2, P2] = [
      [136.5, 235],
      [157, 208],
    ];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    /** Into the building, at right angles to the chord. */
    const into: P2 = [(b[1] - a[1]) / -long, (b[0] - a[0]) / long];
    const hollow = (t: number, out = 0): P2 => {
      const d = Math.sin(t * Math.PI) * 4 - out;
      return [
        a[0] + (b[0] - a[0]) * t + into[0] * d - 161,
        a[1] + (b[1] - a[1]) * t + into[1] * d - 228,
      ];
    };
    const curve = Array.from({ length: 11 }, (_, i) => hollow(i / 10));
    const rest = local(161, 228, [
      [165.1, 212.4],
      [181.6, 212.4],
      [182.4, 241],
      [165.6, 240.9],
      [158.8, 249.5],
    ]);
    const o = [...curve, ...rest];
    kit.both("floodStoneMid").walls(o, { from: -8, to: 1, top: false });
    kit.both("decoCream").walls(o, { from: 1, to: 80, bay: 2, storey: 3.8 });
    for (const [y, h, stuff, out] of [
      [15.5, 2, "floodStone", 0.6],
      [30, 0.8, "floodStoneMid", 0.4],
      [61, 1.6, "floodStone", 0.8],
      [77.5, 3, "floodStone", 1],
    ] as const)
      kit
        .both(stuff)
        .walls(
          [...Array.from({ length: 11 }, (_, i) => hollow(i / 10, out)), ...grown(rest, out)],
          { from: y, to: y + h, bottom: true },
        );
    // The great arch of the entrance, lit, between giant columns.
    for (let i = 3; i < 7; i++) {
      const [p, q] = [hollow(i / 10, 0.15), hollow((i + 1) / 10, 0.15)];
      kit.near("warmWindow").facing(
        [
          [p[0], 0.3, p[1]],
          [q[0], 0.3, q[1]],
          [q[0], i === 3 || i === 6 ? 11.5 : 14, q[1]],
          [p[0], i === 3 || i === 6 ? 11.5 : 14, p[1]],
        ],
        [-into[0], 0, -into[1]],
      );
    }
    ring(kit, "lineBrown", curve.slice(3, 8), 7, 0.15);
    for (const t of [0.04, 0.17, 0.29, 0.71, 0.83, 0.96]) {
      const [x, z] = hollow(t, 0.55);
      column(kit, "floodCream", [x, 0, z], 0.75, 15.5);
    }
    for (let i = 0; i < 9; i++) {
      const [x, z] = hollow(0.06 + i * 0.11, 0.7);
      column(kit, "floodCream", [x, 63, z], 0.6, 14.5);
    }
    for (let i = 1; i < curve.length; i++)
      for (const [x, z] of along(curve[i - 1]!, curve[i]!, 4).slice(1))
        kit.near("floodStoneDim").bar([x, 17, z], [x, 61, z], 0.45, 0.45);
    for (let i = 0; i < rest.length; i++)
      for (const [x, z] of along(rest[i]!, rest[(i + 1) % rest.length] ?? rest[0]!, 4).slice(0, -1))
        if (i < rest.length - 1) kit.near("floodStoneDim").bar([x, 17, z], [x, 77, z], 0.45, 0.45);
    // The round temple.
    const [x, z] = [3.8, -8.4];
    kit.both("floodStone").walls(circle(x, z, 6.6, 16), { from: 80, to: 84 });
    kit.both("warmWindow").walls(circle(x, z, 3.2, 12), { from: 84, to: 91.5, top: false });
    for (const [p, q] of circle(x, z, 5.3, 12)) column(kit, "floodCream", [p, 84, q], 0.45, 7.5, 8);
    kit.far("floodStone").walls(circle(x, z, 5, 8), { from: 84, to: 91.5 });
    kit.both("floodCream").walls(circle(x, z, 6.2, 16), { from: 91.5, to: 93, bottom: true });
    kit.both("floodStone").lathe([x, 93, z], dome(5, 4), 16);
    kit.both("floodCream").lathe(
      [x, 97, z],
      [
        [0, 0.8],
        [1.6, 0.7],
        [2.6, 0.1],
      ],
      8,
    );
    kit.near("lineLampWarm").lamp([x, 100, z], 0.35);
    for (const t of [0.05, 0.3, 0.7, 0.95]) {
      const [p, q] = hollow(t, 2);
      kit.near("lampWarm").box([p, 0.25, q], [0.4, 0.3, 0.4]);
    }
  },
};

function column(kit: Kit, stuff: Stuff, at: V3, r: number, high: number, sides = 10): void {
  kit.near(stuff).lathe(
    at,
    [
      [0, r * 1.35],
      [r * 0.6, r * 1.35],
      [r * 0.8, r],
      [high - r * 1.6, r * 0.85],
      [high - r * 0.5, r * 1.4],
      [high, r * 1.4],
    ],
    sides,
  );
}

/* ---------- 1929: black granite, dark green terra-cotta, gold on top. ---------- */

const onPlot = (x: number, z: number, w: number, d: number): P2[] => rect(x - 165, z - 385, w, d);

const greenGoldTower: Model = {
  id: "green-gold-tower",
  marks: [19],
  at: [165, 5.3, 385],
  far: 1000,
  build(kit) {
    const base = onPlot(165, 385.8, 39.8, 43.6);
    kit.both("black").walls(base, { from: -8, to: 16.5 });
    base.forEach((a, i) => {
      const b = base[(i + 1) % 4]!;
      const spots = along(a, b, 5);
      for (let k = 1; k < spots.length; k++) {
        const [p, q] = [spots[k - 1]!, spots[k]!];
        const at = (t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        const [l, r] = along(at(0.18), at(0.82), 1e4, -outward(base, i) * 0.12) as [P2, P2];
        kit.near("warmWindow").facing(
          [
            [l[0], 0.4, l[1]],
            [r[0], 0.4, r[1]],
            [r[0], 8.5, r[1]],
            [l[0], 8.5, l[1]],
          ],
          [(l[0] + r[0]) / 2, 0, (l[1] + r[1]) / 2],
        );
      }
    });
    band(kit, "floodGold", base, 9.6, 9.9, 0.2);
    band(kit, "gold", base, 15, 16.5, 0.3);
    const tiers = [
      { o: onPlot(165, 376.5, 39.4, 25.4), from: 16.5, to: 97 },
      { o: onPlot(165, 376.5, 30, 22), from: 97, to: 114 },
      { o: onPlot(165, 376.5, 19, 16), from: 114, to: 130 },
    ];
    for (const { o, from, to } of tiers) {
      kit.both("curtainGreen").walls(o, { from, to, bay: 1.8, storey: 3.7 });
      band(kit, "floodGold", o, to - 0.45, to, 0.5, "both");
      band(kit, "gold", o, to - 3, to - 0.45, 0.35);
      o.forEach((a, i) => {
        for (const [x, z] of along(a, o[(i + 1) % 4]!, 3.8)) {
          kit.near("steelGreen").bar([x, from, z], [x, to - 1, z], 0.7, 0.7);
          // Gilded tips of the piers, above each step.
          kit.near("floodGold").walls(rect(x, z, 0.8, 0.8), {
            from: to - 1,
            to: to + 1.8,
            into: rect(x, z, 0.15, 0.15),
          });
        }
      });
    }
    // The gilded crown, like the foil on a bottle's neck.
    const neck = onPlot(165, 376.5, 12, 11);
    kit.both("steelGreen").walls(neck, { from: 130, to: 136 });
    kit.both("floodGold").walls(onPlot(165, 376.5, 10.4, 9.4), {
      from: 136,
      to: 148,
      into: onPlot(165, 376.5, 6, 5.4),
      top: false,
    });
    kit.both("floodGold").walls(onPlot(165, 376.5, 6, 5.4), {
      from: 148,
      to: 153,
      into: onPlot(165, 376.5, 0.6, 0.6),
    });
    for (const [x, z] of [
      ...neck,
      ...along(neck[0]!, neck[1]!, 4),
      ...along(neck[2]!, neck[3]!, 4),
    ])
      kit.near("floodGold").walls(rect(x, z, 1.2, 1.2), {
        from: 130,
        to: 141,
        into: rect(x, z, 0.2, 0.2),
      });
    ring(kit, "lineDark", onPlot(165, 376.5, 8.7, 7.9), 141, 0.18);
    kit.both("lineLampWarm").lamp([0, 154, -8.5], 0.45);
  },
};

/* ---------- 1968: dark curved glass on three lobes. ---------- */

const cloverTower: Model = {
  id: "clover-tower",
  marks: [17],
  at: [1217, 4.2, -168],
  far: 1400,
  build(kit) {
    const o = local(1217, -168, [
      [1202.3, -169.6],
      [1206.4, -177.3],
      [1207.1, -182.5],
      [1207.3, -197],
      [1210.1, -200.8],
      [1212.9, -201.8],
      [1219.8, -202],
      [1224, -199.9],
      [1225.8, -195.3],
      [1226.3, -182.5],
      [1227.3, -177.4],
      [1229.4, -173.3],
      [1235.8, -166.8],
      [1248.3, -159.5],
      [1250.1, -155.1],
      [1249.6, -152.4],
      [1246.4, -146.3],
      [1242.5, -143.5],
      [1237.6, -144.3],
      [1226.3, -150.1],
      [1221.6, -151.8],
      [1216.9, -152],
      [1211.8, -151],
      [1207.8, -149.5],
      [1195.1, -142.5],
      [1190.4, -143.1],
      [1188.3, -145],
      [1184.6, -150.9],
      [1184.4, -155.6],
      [1187.5, -159.4],
      [1198.4, -166.1],
    ]);
    kit.both("curtainDark").walls(o, { from: 12, to: 186, top: false, bay: 1.7, storey: 3.1 });
    kit.both("warmWindow").walls(o, { from: 186, to: 189.6, top: false });
    kit.both("bronzeDark").walls(grown(o, 0.4), { from: 189.6, to: 191.5, bottom: true });
    for (const y of [12, 70, 128, 184.5]) band(kit, "bronzeDark", o, y, y + 1.4, 0.3);
    o.forEach(([x, z], i) => {
      const [p, q] = o[(i + 1) % o.length]!;
      for (const [u, v] of along([x, z], [p, q], 2.6).slice(0, -1))
        kit.near("lineBrown").line(
          [
            [u * 1.008, 12, v * 1.008],
            [u * 1.008, 189.6, v * 1.008],
          ],
          0.12,
        );
    });
    kit.both("black").walls(circle(0, 0, 12.6, 20), { from: 189, to: 197.5 });
    kit.near("warmWindow").walls(circle(0, 0, 12.75, 20), { from: 192.5, to: 194.5, top: false });
    kit.both("lineLampRed").lamp([0, 198.5, 0], 0.5);
    // The low square base with its lit floor and a garden on top.
    const base = local(1217, -168, [
      [1097.1, -135.3],
      [1095.6, -201.4],
      [1260.1, -204.8],
      [1261.3, -139.6],
    ]);
    kit.both("limestone").walls(base, { from: -8, to: 1 });
    kit.both("warmWindow").walls(grown(base, -0.8), { from: 1, to: 5.5, top: false });
    kit.both("brickPale").walls(base, { from: 5.5, to: 11, bay: 3, storey: 5 });
    kit.both("limestone").walls(grown(base, 0.6), { from: 11, to: 12.2, bottom: true });
    base.forEach((a, i) => {
      for (const [x, z] of along(a, base[(i + 1) % 4]!, 7))
        kit.near("limestone").bar([x, 0, z], [x, 11, z], 0.8, 0.8);
    });
  },
};

export const RIVER: readonly Model[] = [
  roundTowers,
  steelBox,
  riverTower,
  merchandiseHall,
  domedTower,
  cupolaTower,
  greenGoldTower,
  cloverTower,
];
