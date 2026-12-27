/** What stands along the bay and on the hills behind: seen from the course at a distance. */
import type { Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { arch, circle, cut, type P2, rect } from "@vektor/shell/shape";
import { arcade, column, curb, GRID, spire } from "./parts";

/** The open rotunda of 1915 at its lagoon, a dome over eight arches, between two bent rows of columns. */
export const palace: Model = {
  id: "palace-of-fine-arts",
  marks: [9],
  at: [-2557, 4, -1512],
  bearing: GRID,
  far: 1400,
  build(kit) {
    const stone = "floodOchre";
    const R = 20;
    kit.both("floodOchreDim").walls(circle(0, 0, R + 9, 8, Math.PI / 8), { from: -5, to: 0.6 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      // A wall of the drum with its arch; between two of them a pier with columns before it.
      const across = 2 * R * Math.tan(Math.PI / 8);
      kit.near(stone).plate(
        [
          [-across / 2, 0],
          [across / 2, 0],
          [across / 2, 26],
          [-across / 2, 26],
        ],
        [arch(0, 0.2, 9, 15, 20, 9)],
        [c * R, 0.6, s * R],
        [-s, 0, c],
        [0, 1, 0],
        3.4,
      );
      const p = a + Math.PI / 8;
      const [pc, ps] = [Math.cos(p), Math.sin(p)];
      const corner = R / Math.cos(Math.PI / 8);
      for (const d of [-2.2, 2.2])
        column(
          kit,
          stone,
          [pc * (corner + 2.6) - ps * d, 0.6, ps * (corner + 2.6) + pc * d],
          0.95,
          19,
          12,
        );
      const at = (u: number, v: number): P2 => [
        pc * (corner + 1.4 + v) - ps * u,
        ps * (corner + 1.4 + v) + pc * u,
      ];
      const box = (y: number, wide: number, deep: number, high: number): void => {
        kit
          .near(stone)
          .walls(
            [
              at(-wide / 2, -deep / 2),
              at(wide / 2, -deep / 2),
              at(wide / 2, deep / 2),
              at(-wide / 2, deep / 2),
            ],
            {
              from: y,
              to: y + high,
              bottom: true,
            },
          );
      };
      box(19.6, 8, 5.6, 2.6);
      box(22.2, 6, 4, 4.6);
      // Light from the floor on the inside.
      kit.near("lampWarm").box([c * (R - 5), 0.8, s * (R - 5)], [0.8, 0.3, 0.8]);
    }
    kit.far(stone).walls(circle(0, 0, R + 2, 8, Math.PI / 8), { from: 0, to: 27 });
    const drum = (y: number, r: number, high: number): void => {
      kit
        .near(stone)
        .walls(circle(0, 0, r, 32), { from: y, to: y + high, top: y > 33, bottom: true });
    };
    drum(26.6, R + 1.6, 1.4);
    drum(28, R - 0.4, 5);
    drum(33, R + 0.4, 1);
    kit.both("floodOchreDim").lathe(
      [0, 34, 0],
      Array.from({ length: 9 }, (_, i): P2 => {
        const t = (i / 8) * (Math.PI / 2);
        return [Math.sin(t) * 14.6, Math.max(0.05, Math.cos(t) * (R - 1.2))];
      }),
      32,
    );
    // The dome from inside, seen through the arches.
    kit.near(stone).grid(
      Array.from({ length: 7 }, (_, r) => {
        const t = (r / 6) * (Math.PI / 2);
        return Array.from({ length: 25 }, (__, i): V3 => {
          const a = (i / 24) * Math.PI * 2;
          const w = Math.max(0.05, Math.cos(t) * (R - 2.4));
          return [Math.cos(a) * w, 27 + Math.sin(t) * 13, Math.sin(a) * w];
        });
      }),
    );
    // The colonnades: two arcs around a middle in the west, columns in pairs under a heavy beam, boxes at the ends.
    const [mx, mz, r] = [49, 0, 88];
    for (const side of [-1, 1]) {
      const [from, to] = [0.36, 1.12];
      const steps = 15;
      const at = (k: number, out: number): P2 => {
        const a = Math.PI - side * (from + ((to - from) * k) / steps);
        return [mx + Math.cos(a) * (r + out), mz - Math.sin(a) * (r + out)];
      };
      for (let k = 0; k <= steps; k++)
        for (const out of [-3.2, 3.2]) {
          const [x, z] = at(k, out);
          column(kit, stone, [x, 0, z], 0.82, 14.6, 8);
          if (k < steps) {
            const [x2, z2] = at(k + 1, out);
            kit.both(stone).bar([x, 15.8, z], [x2, 15.8, z2], 2.4, 2.4);
          }
        }
      for (const k of [0, 5, 10, 15]) {
        const [x, z] = at(k, 0);
        kit.both(stone).walls(circle(x, z, 4.6, 4, Math.PI / 4 - side * 0.3), {
          from: 17,
          to: 21,
          bottom: true,
        });
      }
    }
    for (const [x, z] of circle(26, 0, 20, 9)) kit.near("lineLampWarm").lamp([x + 6, 0.6, z], 0.12);
  },
};

const flutes = (r: number): P2[] =>
  Array.from({ length: 48 }, (_, i): P2 => {
    const a = (i / 48) * Math.PI * 2;
    const w = r - (i % 2 ? 0.42 : 0);
    return [Math.cos(a) * w, Math.sin(a) * w];
  });
/** 64 m of fluted concrete on Telegraph Hill, arches around the platform at its top. */
export const coitTower: Model = {
  id: "coit-tower",
  marks: [10],
  at: [1184.7, 82, -1451.9],
  bearing: GRID,
  far: 1500,
  build(kit) {
    kit.both("floodStoneDim").walls(rect(0, 0, 17, 17), { from: -8, to: 7 });
    kit.near("floodStone").walls(flutes(5.6), { from: 7, to: 51, into: flutes(5.1) });
    kit.far("floodStone").walls(circle(0, 0, 5.4, 10), { from: 7, to: 51 });
    for (const [y, r, high] of [
      [51, 4.9, 6.4],
      [57.4, 4.2, 5],
    ] as const) {
      kit.both("floodWhite").walls(circle(0, 0, r, 16), { from: y, to: y + high });
      for (let i = 0; i < 16; i += 2) {
        const a = ((i + 0.5) / 16) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const w = r * Math.cos(Math.PI / 16) + 0.04;
        const hole = arch(0, y + 0.8, 1.05, y + high * 0.55, y + high * 0.75, 4);
        kit
          .near("warmWindow")
          .face(hole.map(([u, v]) => [c * w + s * u, v, s * w - c * u] as const));
      }
      curb(kit, "floodWhite", [0, y + high - 0.5, 0], r, 0.6, 0.5, undefined, 24);
    }
    kit.both("lineLampRed").lamp([0, 63.4, 0], 0.3);
  },
};

/** 1898: two hundred metres of arches along the water and a tower with four clocks. */
export const ferryBuilding: Model = {
  id: "ferry-building",
  marks: [13],
  at: [2275, 3, -692],
  bearing: 323.7,
  far: 1300,
  build(kit) {
    const [x, w, d] = [0, 50, 198];
    kit.both("floodStoneMid").walls(rect(x, 0, w - 2, d), { from: -4, to: 13 });
    arcade(kit, "floodStone", [x, 0, 0], w, d, 11);
    kit.near("warmWindow").walls(rect(x, 0, w - 1.4, d - 4), { from: 0.5, to: 8, top: false });
    kit.near("floodStone").walls(rect(x, 0, w + 1, d + 1), { from: 13, to: 14, bottom: true });
    kit
      .both("clearGlass")
      .walls(rect(x, 0, 12, d - 10), { from: 14, to: 18, into: rect(x, 0, 2, d - 12) });
    const [tx, tz] = [-20, 0];
    kit.both("floodStone").walls(cut(tx, tz, 10.5, 10.5, 0.8, true), { from: 0, to: 44 });
    for (const [y, size, high] of [
      [44, 11.4, 1],
      [45, 8.6, 8],
      [53, 9.4, 0.8],
      [53.8, 6.4, 7],
      [60.8, 7, 0.7],
    ] as const)
      kit
        .both("floodStone")
        .walls(rect(tx, tz, size, size), { from: y, to: y + high, bottom: true });
    spire(kit, "floodStoneDim", [tx, 61.5, tz], 5.4, 10, 8);
    kit.near("lineWhite").line(
      [
        [tx, 70, tz],
        [tx, 77, tz],
      ],
      0.12,
    );
    for (const [c, s] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const put = ([u, v]: P2, out: number): V3 => [
        tx + c * (5.3 + out) + s * u,
        v,
        tz + s * (5.3 + out) - c * u,
      ];
      kit.both("lampWhite").face(circle(0, 37, 3.3, 20).map((p) => put(p, 0.1)));
      kit.near("lineDark").line([put([0, 37], 0.2), put([0, 39.6], 0.2)], 0.14);
      kit.near("lineDark").line([put([0, 37], 0.2), put([1.7, 36.2], 0.2)], 0.16);
    }
  },
};

const leg = (i: number, [y, r]: P2): V3 => {
  const a = (i / 3) * Math.PI * 2;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};
/** 1973, steel on its hill, 298 m: three legs that lean together at the waist and part again. */
export const sutroTower: Model = {
  id: "sutro-tower",
  marks: [14],
  at: [-2951.7, 254, 3782.2],
  bearing: 20,
  far: 2500,
  build(kit) {
    const waist: P2[] = [
      [-4, 26],
      [57, 20],
      [114, 14.5],
      [172, 11],
      [232, 15.5],
    ];
    for (let i = 0; i < 3; i++) {
      const path = waist.map((p) => leg(i, p));
      path.slice(1).forEach((b, k) => {
        const stuff = k % 2 ? "steelWhite" : "steelOrangeRed";
        kit.both(stuff).bar(path[k]!, b, 2.6, 2.6);
      });
      waist.forEach((p, k) => {
        const [a, b] = [leg(i, p), leg((i + 1) % 3, p)];
        kit.both(k % 2 ? "steelOrangeRed" : "steelWhite").bar(a, b, 2, 3.4);
        const above = waist[k + 1];
        if (!above) return;
        kit
          .both("lineWhite")
          .line([a, leg((i + 1) % 3, above)], 0.18)
          .line([b, leg(i, above)], 0.18);
      });
      const top = leg(i, waist.at(-1)!);
      for (const [from, to, w, stuff] of [
        [232, 262, 2, "steelOrangeRed"],
        [262, 282, 1.3, "steelWhite"],
        [282, i === 0 ? 298 : 291, 0.7, "steelOrangeRed"],
      ] as const)
        kit.both(stuff).walls(rect(top[0], top[2], w, w), { from, to });
      for (const y of [114, 172, 232, 262, i === 0 ? 299 : 292]) {
        const near = waist.find((p) => p[0] === y);
        const [x, , z] = near ? leg(i, near) : top;
        kit.both("lineLampRed").lamp([x, y + 2, z], 0.8);
      }
    }
  },
};

/** The brick fort of 1861 under the arch of the bridge: three storeys of casemates around a yard. */
export const fort: Model = {
  id: "fort-point",
  marks: [2],
  at: [-5085.9, 3, -2360.2],
  bearing: 0,
  far: 900,
  build(kit) {
    const outline: P2[] = [
      [-30, 38],
      [28, 0],
      [27, -20],
      [36, -30],
      [30, -38],
      [20, -33],
      [8, -40],
      [-24, -18],
      [-36, -20],
      [-40, -10],
      [-31, -4],
    ];
    const inside = outline.map(([x, z]): P2 => [x * 0.62 - 1, z * 0.62]);
    kit
      .both("brickPlain")
      .walls(outline, { from: -6, to: 14, top: false })
      .walls(inside, { from: -6, to: 0.3 });
    const wall = kit.near("brickPlain");
    wall.flat(outline, 14, true, [inside]);
    inside.forEach((a, i) => {
      const b = inside[(i + 1) % inside.length]!;
      wall.facing(
        [
          [a[0], 0, a[1]],
          [b[0], 0, b[1]],
          [b[0], 14, b[1]],
          [a[0], 14, a[1]],
        ],
        [-a[0], 0, -a[1]],
      );
    });
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.floor(long / 5.5);
      const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      for (let k = 0; k < n; k++)
        for (const y of [2.4, 6.4, 10.4]) {
          const s = (long * (k + 0.5)) / n;
          const hole = arch(0, y, 0.9, y + 0.8, y + 1.25, 3);
          kit.near("black").facing(
            hole.map(
              ([u, v]) =>
                [a[0] + ux * (s + u) - uz * 0.06, v, a[1] + uz * (s + u) + ux * 0.06] as const,
            ),
            [-uz, 0, ux],
          );
        }
    });
    // The small lighthouse on its wall.
    kit.near("white").walls(circle(-26, -8, 1.1, 8), { from: 14, to: 20 });
    kit.near("lampWarm").walls(circle(-26, -8, 0.9, 8), { from: 20, to: 21.4 });
  },
};
