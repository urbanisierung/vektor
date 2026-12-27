/** What stands over the roofs: the tower with the golden top and its web of cables, the tower of three petals at Barangaroo, and the fair across the water. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { beacon } from "@vektor/hudson/landmarks/steel";
import { circle, type P2, rank, rect, type V3 } from "@vektor/shell/shape";

/** 1981: a thin shaft held by 56 cables in two families that cross, a turret like a bucket of gold, a mast. Its foot is on the roofs. */
export const goldenTop: Model = {
  id: "golden-top",
  marks: [4],
  at: [-5, 26, 943],
  far: 900,
  build(kit) {
    kit.near("steelPale").lathe(
      [0, 20, 0],
      [
        [0, 3.4],
        [212, 3.4],
      ],
      14,
    );
    kit.far("steelPale").walls(rect(0, 0, 6.4, 6.4), { from: 20, to: 236 });
    for (let y = 26; y < 232; y += 4.6)
      kit.near("steelGrey").walls(circle(0, 0, 3.55, 14), { from: y, to: y + 0.3 });
    const [low, ring, high] = [36, 196, 230];
    for (let i = 0; i < 28; i++)
      for (const s of [-1, 1]) {
        const a = (i / 28) * Math.PI * 2;
        const at = (turn: number, r: number, y: number): V3 => [
          Math.cos(a + turn * s) * r,
          y,
          Math.sin(a + turn * s) * r,
        ];
        const line = [at(0, 17, low), at(1.9, 7.6, ring), at(2.4, 9.4, high)];
        kit.near("lineFloodWhite").line(line, 0.09, rank(i, 2));
        if (i % 4 === 0) kit.far("lineFloodWhite").line(line, 0.12);
      }
    kit.near("steelPale").walls(circle(0, 0, 8, 28), { from: ring - 0.4, to: ring + 0.4 });
    // Metres over its foot.
    const cup: P2[] = [
      [226, 6],
      [231, 10],
      [235, 13.4],
      [237, 14.6],
    ];
    const upper: P2[] = [
      [251, 14.6],
      [254, 13],
      [255, 9.4],
      [262, 9],
      [263, 7],
      [266, 4],
    ];
    for (const level of ["near", "far"] as const) {
      const sides = level === "near" ? 40 : 14;
      kit[level]("floodGold").lathe([0, 0, 0], cup, sides);
      kit[level]("gold").lathe([0, 0, 0], upper, sides);
      for (let k = 0; k < 4; k++) {
        const y = 237 + k * 3.5;
        // A floor of windows, a band of gold.
        kit[level]("lampWindow").lathe(
          [0, y, 0],
          [
            [0, 14.3],
            [1.5, 14.3],
          ],
          sides,
        );
        kit[level]("floodGold").lathe(
          [0, y + 1.5, 0],
          [
            [0, 14.3],
            [0, 14.9 - k * 0.1],
            [2, 14.9 - k * 0.1],
            [2, 14.3],
          ],
          sides,
        );
      }
    }
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      kit.near("bronzeDark").box([Math.cos(a) * 14.5, 244, Math.sin(a) * 14.5], [0.3, 14, 0.3]);
    }
    const mast = kit.both("steelPale");
    mast.walls(circle(0, 0, 1.5, 8), { from: 265, to: 276 });
    mast.walls(circle(0, 0, 0.7, 6), { from: 276, to: 284, into: circle(0, 0, 0.25, 6) });
    for (const y of [268, 274, 284.5]) beacon(kit, [0, y, y > 280 ? 0 : 1.8]);
  },
};
// The outline: one lobe long, two short ones.
const outline = (y: number, n: number): P2[] => {
  const t = y / 268;
  const turn = 0.7 + t * 1.05;
  const size = 1 + 0.1 * Math.sin(t * Math.PI) - 0.62 * Math.max(0, (t - 0.62) / 0.38) ** 2;
  return Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2;
    const r = (17.6 + 4.4 * Math.cos(3 * a) + 3.2 * Math.cos(a)) * size;
    return [Math.cos(a + turn) * r, Math.sin(a + turn) * r];
  });
};

/** 271 m, 2020: three petals of glass that twist as they rise and close to a point one after the other. */
export const petals: Model = {
  id: "petals",
  marks: [11],
  at: [-733, 3, 5],
  far: 900,
  build(kit) {
    for (const [level, n, step] of [
      ["near", 24, 20.6],
      ["far", 9, 53.6],
    ] as const)
      for (let y = 0; y < 267; y += step) {
        const to = Math.min(268, y + step);
        kit[level]("curtainBlue").walls(outline(y, n), {
          from: y,
          to,
          into: outline(to, n),
          top: to > 260,
        });
        kit[level]("floodSteelWhite").walls(
          outline(y, n).map(([x, z]): P2 => [x * 1.012, z * 1.012]),
          { from: y - 0.3, to: y + 0.4, top: false },
        );
      }
    // Edges of light between the petals, from the foot to the top.
    for (let k = 0; k < 24; k += 4)
      kit.near("lineFloodWhite").line(
        Array.from({ length: 27 }, (_, i): V3 => {
          const [x, z] = outline(i * 10.3, 24)[k]!;
          return [x * 1.01, i * 10.3, z * 1.01];
        }),
        0.16,
      );
    beacon(kit, [0, 270, 0]);
  },
};

const COLOURS = [
  "lineLampRed",
  "lineLampWarm",
  "lineLampBlue",
  "lineLampGreen",
  "lineLamp",
] as const;
/** The fair at Milsons Point: a wheel full of lamps, a row of halls with little towers, strings of lights along the water. No name on it. */
export const fair: Model = {
  id: "fair",
  at: [92, 2.6, -1540],
  bearing: 8,
  far: 900,
  build(kit: Kit) {
    const [r, hub]: P2 = [17, 21];
    const [wx, wz] = [4, 58];
    const at = (a: number, q: number, x: number): V3 => [
      wx + x,
      hub + Math.sin(a) * q,
      wz + Math.cos(a) * q,
    ];
    for (const x of [-1.4, 1.4]) {
      const ring = Array.from({ length: 25 }, (_, i) => at((i / 24) * Math.PI * 2, r, x));
      kit.near("lineWhite").line(ring, 0.12);
      for (const z of [-9, 9])
        kit.near("lineWhite").line(
          [
            [wx + x * 2, 0, wz + z],
            [wx + x, hub, wz],
          ],
          0.22,
        );
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const lamp = COLOURS[i % 5]!;
      kit.near("lineWhite").line([at(a, 1, 0), at(a, r, 0)], 0.06);
      for (let k = 2; k <= 8; k++) {
        kit.near(lamp).lamp(at(a, (r * k) / 8, 1.5), 0.13);
        kit.near(lamp).lamp(at(a, (r * k) / 8, -1.5), 0.13);
      }
      kit.far(lamp).lamp(at(a, r, 0), 0.35);
      if (i % 2) continue;
      const [x, y, z] = at(a, r + 0.4, 0);
      kit.near(i % 4 ? "red" : "white").box([x, y - 1.3, z], [2, 1.5, 1.5]);
    }
    // Halls with towers: striped pinnacles outlined in lamps.
    const pinnacle = (x: number, z: number, high: number, w: number, k: number): void => {
      kit.both("floodCream").walls(rect(x, z, w, w), { from: 0, to: high });
      const roof = COLOURS[k % 4]!;
      kit.both(k % 2 ? "floodRed" : "floodCopper").walls(rect(x, z, w * 1.15, w * 1.15), {
        from: high,
        to: high + w * 1.7,
        into: rect(x, z, 0.2, 0.2),
      });
      for (const [a, b] of rect(x, z, w * 1.02, w * 1.02)) {
        for (let y = 1; y < high; y += 1.6) kit.near(roof).lamp([a, y, b], 0.1, y % 2 ? 2 : 6);
        for (let t = 0; t < 1; t += 0.14)
          kit.near(roof).lamp([a + (x - a) * t, high + w * 1.7 * t, b + (z - b) * t], 0.1);
      }
      kit.far(roof).lamp([x, high + w * 1.7, z], 0.5);
    };
    for (let i = 0; i < 4; i++) {
      pinnacle(-26, 26 - i * 13, 17, 4.4, i);
      pinnacle(-14, 26 - i * 13, 14, 3.4, i + 1);
    }
    for (const x of [-9, 9]) pinnacle(30 + x, 74, 24, 4.6, x > 0 ? 2 : 1);
    // Strings of lamps from mast to mast along the quay.
    for (let i = 0; i < 12; i++) {
      const [a, b] = [80 - i * 15, 80 - (i + 1) * 15];
      kit.near("lineWhite").line(
        [
          [-36, 0, a],
          [-36, 7, a],
        ],
        0.08,
      );
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const p: V3 = [-36, 7 - 4.4 * t * (1 - t), a + (b - a) * t];
        kit.near(COLOURS[k % 5]!).lamp(p, 0.12);
        if (k % 5 === 0) kit.far("lineLampWarm").lamp(p, 0.3);
      }
    }
  },
};
