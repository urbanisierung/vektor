/** On top of Nob Hill, all beside California Street: the cathedral, the great hotels, and at its foot the old church and Chinatown's corner. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { arch, circle, cut, type P2, rect } from "@vektor/shell/shape";
import { column, gable, GRID, spire, windows } from "./parts";

/** Grace Cathedral: French Gothic in pale concrete, its two towers and the rose window look east, down the hill. */
export const graceCathedral: Model = {
  id: "grace-cathedral",
  marks: [6],
  at: [513, 87, -283],
  // The front (-z) looks east along California Street.
  bearing: GRID + 90,
  far: 900,
  build(kit) {
    const front = -45;
    const stone = "floodStoneMid";
    // Nave, aisles, transept, choir.
    kit.both(stone).walls(rect(0, 4, 13.5, 86), { from: -8, to: 27 });
    gable(kit, "copper", [0, 27, 4], 14.5, 86, 7);
    for (const x of [-1, 1])
      kit.both(stone).walls(rect(x * 10.4, 4, 7.4, 80), { from: -8, to: 13 });
    kit.both(stone).walls(rect(0, 14, 34, 14), { from: -8, to: 27 });
    gable(kit, "copper", [0, 27, 14], 34, 15, 7, "x");
    kit.both(stone).walls(circle(0, 47, 7, 10), { from: -8, to: 27 });
    spire(kit, "copper", [0, 27, 47], 14, 6, 10);
    // Tall windows between buttresses, lit from inside.
    for (let i = 0; i < 9; i++) {
      const z = front + 13 + i * 8.6;
      for (const s of [-1, 1]) {
        const x = s * 14.3;
        kit.near(stone).box([x, 6, z - 4.3], [2.4, 20, 1.3]);
        kit.near(stone).bar([x, 15, z - 4.3], [s * 7, 23, z - 4.3], 0.7, 1.1);
        for (const [wx, foot, high, w] of [
          [14.16, 1, 10, 3],
          [6.84, 15, 10, 3.2],
        ] as const) {
          const window = arch(0, 0, w, high * 0.62, high, 5);
          kit
            .near("warmWindow")
            .face(
              (s > 0 ? window.toReversed() : window).map(
                ([u, v]) => [s * wx, foot + v, z + u] as const,
              ),
            );
          kit.near("linePale").line(
            [
              [s * (wx + 0.05), foot, z],
              [s * (wx + 0.05), foot + high, z],
            ],
            0.12,
          );
        }
      }
    }
    // The front: portals in three deep arches, the rose, a gallery, two towers with open belfries.
    for (const x of [-10.4, 10.4]) {
      kit.both(stone).walls(cut(x, front, 11, 11, 1.3, true), { from: -8, to: 32 });
      for (const [fx, fz, u] of [
        [0, -1, [1, 0, 0]],
        [0, 1, [1, 0, 0]],
        [-1, 0, [0, 0, 1]],
        [1, 0, [0, 0, 1]],
      ] as const)
        kit.near(stone).plate(
          [
            [-4.6, 32],
            [4.6, 32],
            [4.6, 50],
            [-4.6, 50],
          ],
          [arch(-2.1, 34, 2.7, 43, 46.5, 5), arch(2.1, 34, 2.7, 43, 46.5, 5)],
          [x + fx * 4.6, 0, front + fz * 4.6],
          u,
          [0, 1, 0],
          0.9,
        );
      kit.far(stone).walls(rect(x, front, 9.6, 9.6), { from: 32, to: 50 });
      kit.near("lampWarm").box([x, 33.2, front], [3, 0.5, 3]);
      kit.both(stone).walls(rect(x, front, 10.6, 10.6), { from: 50, to: 51.4 });
      for (const [cx, cz] of rect(x, front, 9.2, 9.2)) spire(kit, stone, [cx, 51.4, cz], 1.7, 5.4);
    }
    kit.both(stone).walls(rect(0, front + 1.5, 11, 8), { from: -8, to: 32 });
    const face = front - 2.62;
    for (const [r, stuff] of [
      [4.9, "floodStone"],
      [4.1, "leadedAmber"],
    ] as const)
      kit.near(stuff).face(
        circle(0, 20, r, 24)
          .map(([u, v]) => [u, v, face - (r < 4.5 ? 0.12 : 0.02)] as const)
          .toReversed(),
      );
    // Buttresses in steps, ledges across the front, small arches in a row over the portals.
    for (const x of [-15.9, -5.3, 5.3, 15.9])
      for (const [from, to, deep] of [
        [-8, 13, 2.6],
        [13, 26, 1.9],
        [26, 40, 1.2],
      ] as const)
        kit
          .near(stone)
          .walls(rect(x, front - 5.4 - deep / 2, 1.7, deep + 0.6), {
            from,
            to,
            into: rect(x, front - 5.4 - deep / 2 + 0.3, 1.7, deep),
          });
    for (const [y, high] of [
      [12.6, 0.8],
      [26.4, 0.9],
      [31.6, 1.1],
    ] as const) {
      for (const x of [-10.4, 10.4]) kit.near("floodStone").box([x, y, front], [12, high, 12]);
      kit.near("floodStone").box([0, y, front], [11, high, 5.6]);
    }
    for (const x of [-10.4, 10.4])
      for (let i = -2; i <= 2; i++)
        for (const y of [14.4, 21.4])
          kit.near(i % 2 ? "leadedAmber" : "leadedBlue").face(
            arch(x + i * 1.5, y, 0.8, y + 2.6, y + 3.9, 4)
              .map(([u, v]) => [u, v, front - 5.56] as const)
              .toReversed(),
          );
    for (let i = 0; i < 13; i++) {
      const [a, r] = [(i / 12 + 1 / 24) * Math.PI * 2, i < 12 ? 2.9 : 0];
      kit.near("leadedBlue").face(
        circle(Math.cos(a) * r, 20 + Math.sin(a) * r, i < 12 ? 0.55 : 0.95, 10)
          .map(([u, v]) => [u, v, face - 0.16] as const)
          .toReversed(),
      );
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      kit.near("lineWhite").line(
        [
          [Math.cos(a) * 1.1, 20 + Math.sin(a) * 1.1, face - 0.2],
          [Math.cos(a) * 4.1, 20 + Math.sin(a) * 4.1, face - 0.2],
        ],
        0.09,
      );
    }
    for (const [x, w, high] of [
      [0, 5.2, 10],
      [-10.4, 3.8, 8],
      [10.4, 3.8, 8],
    ] as const) {
      const z = x === 0 ? face : front - 5.6;
      const ring = (grow: number): P2[] => arch(x, 0, w + grow, high * 0.55, high + grow / 2, 6);
      kit.near("floodStone").face(
        ring(1.8)
          .map(([u, v]) => [u, v, z - 0.06] as const)
          .toReversed(),
      );
      kit.near("bronze").face(
        ring(0)
          .map(([u, v]) => [u, v, z - 0.14] as const)
          .toReversed(),
      );
    }
    // Steps down to the street, and the slender spire over the crossing.
    for (let i = 0; i < 10; i++)
      kit.near("graniteGrey").box([0, -0.2 - i * 0.42, front - 8 - i * 0.7], [30, 0.42, 5]);
    spire(kit, "copper", [0, 33, 14], 4.4, 41, 8);
    kit.both("lineLampWarm").lamp([0, 74.6, 14], 0.2);
  },
};

/** A hotel's body: walls with windows, a base with arches of light, a cornice. */
function body(
  kit: Kit,
  outline: readonly P2[],
  from: number,
  to: number,
  stuff: "decoCream" | "terracotta" | "brickPale",
): void {
  if (stuff === "decoCream") {
    kit.far(stuff).walls(outline, { from, to });
    kit.near("floodStoneMid").walls(outline, { from, to });
    outline.forEach((a, i) =>
      windows(kit, outline[(i + 1) % outline.length]!, a, {
        from: to - 34,
        to: to - 1.4,
        bay: 3.3,
        storey: 4.1,
      }),
    );
  } else kit.both(stuff).walls(outline, { from, to });
  const [xs, zs] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  kit.near("floodCream").walls(rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 1.4, z1 - z0 + 1.4), {
    from: to - 1.4,
    to,
  });
}
const flags = (kit: Kit, at: readonly (readonly [number, number, number])[]): void => {
  for (const [x, y, z] of at) {
    kit.near("lineWhite").line(
      [
        [x, y, z],
        [x, y + 7, z],
      ],
      0.07,
    );
    kit.near("red").box([x + 0.9, y + 6.3, z], [1.8, 1.1, 0.05]);
  }
};

/** The white hotel of 1907 over a drive with columns, and its tower of 1961. */
export const fairmont: Model = {
  id: "fairmont",
  marks: [8],
  at: [817, 76, -350],
  bearing: GRID,
  far: 1000,
  build(kit) {
    body(kit, rect(-20, 4, 66, 74), -14, 27, "decoCream");
    body(kit, rect(38, -6, 50, 64), -18, 12, "decoCream");
    // The front looks west to the park on the hill.
    const x = -53.6;
    kit.near("floodCream").walls(rect(-52.6, 4, 3, 76), { from: -14, to: 9 });
    for (let i = 0; i < 9; i++) {
      const z = 4 + (i - 4) * 4.6;
      column(kit, "floodCream", [x - 1.6, 9, z], 0.62, 12);
    }
    kit.near("floodCream").box([x - 1, 22, 4], [4.4, 2, 42]);
    gable(kit, "floodCream", [x - 1, 23, 4], 4.4, 26, 4, "x");
    for (let i = 0; i < 13; i++) {
      const z = 4 + (i - 6) * 5.4;
      const door = arch(z, 0, 2.6, 3.4, 5, 5);
      kit.near("lampWarm").face(door.map(([u, v]) => [-54.2, v, u] as const));
    }
    // The roof over the way in.
    kit.near("floodCream").box([x - 7, 5.6, 4], [10, 0.7, 26]);
    kit.near("lampWarm").box([x - 7, 5.2, 4], [9, 0.12, 25]);
    for (const z of [-7, 4, 15]) column(kit, "floodCream", [x - 11, 0, z], 0.4, 5.3);
    flags(
      kit,
      [-30, -18, -6, 6, 18, 30].map((z) => [x + 2, 27, z + 4] as const),
    );
    // The tower, a crown of light on top.
    kit.both("decoWhite").walls(rect(47, -24, 29, 19), { from: -14, to: 96 });
    kit.both("lampWarm").walls(rect(47, -24, 29.5, 19.5), { from: 96, to: 97.4 });
    kit.both("curtain").walls(rect(47, -24, 24, 15), { from: 97.4, to: 103 });
  },
};

/** The brick tower of 1926 with two wings; the bar on its roof looks over the whole city. */
export const markHopkins: Model = {
  id: "mark-hopkins",
  marks: [7],
  at: [800, 80, -239],
  bearing: GRID,
  far: 1000,
  build(kit) {
    kit.both("floodStoneDim").walls(rect(4, 6, 60, 52), { from: -14, to: 6 });
    // Wings that open towards the corner of California and Mason Street.
    for (const [x, z, w, d] of [
      [18, -4, 28, 17],
      [-10, 20, 18, 26],
    ] as const) {
      body(kit, rect(x, z, w, d), 6, 58, "terracotta");
      for (const s of [-1, 1])
        gable(
          kit,
          "floodStoneDim",
          [x + (w > d ? s * (w / 2 - 3) : 0), 58, z + (w > d ? 0 : s * (d / 2 - 3))],
          5.4,
          5.4,
          4.6,
        );
    }
    kit.both("terracotta").walls(cut(0, 2, 22, 22, 4), { from: 6, to: 74 });
    kit.near("floodCream").walls(cut(0, 2, 23, 23, 4.2), { from: 72.6, to: 74 });
    kit.both("terracotta").walls(cut(0, 2, 18.5, 18.5, 3.4), { from: 74, to: 82 });
    // The bar: a band of glass all around.
    kit.both("warmWindow").walls(cut(0, 2, 17.8, 17.8, 3.2), { from: 82, to: 86.4 });
    for (const [x, z] of circle(0, 2, 9.5, 28))
      kit.near("lineWhite").line(
        [
          [x, 82, z],
          [x, 86.4, z],
        ],
        0.09,
      );
    kit.both("floodCream").walls(cut(0, 2, 19, 19, 3.4), { from: 86.4, to: 88 });
    spire(kit, "floodCopper", [0, 88, 2], 13, 9, 8);
    flags(kit, [[0, 96, 2]]);
  },
};

/** The cathedral of 1854: red brick on granite from China, a square tower with a clock over the corner of Grant Avenue. */
export const oldSaintMarys: Model = {
  id: "old-saint-marys",
  marks: [11],
  at: [1191, 30, -397],
  bearing: GRID,
  far: 700,
  build(kit) {
    const brick = "brickPlain";
    kit.both(brick).walls(rect(-3, -2, 22, 44), { from: -8, to: 14 });
    gable(kit, "roof", [-3, 14, -2], 23, 44, 7);
    // The tower stands before the nave, in the middle of its front to California Street (+z).
    kit.both(brick).walls(cut(-3, 22, 8.4, 8.4, 0.7, true), { from: -8, to: 27 });
    kit.near("floodStone").walls(rect(-3, 22, 9, 9), { from: 18.4, to: 19 });
    kit.both("floodStone").walls(rect(-3, 22, 9.4, 9.4), { from: 27, to: 28 });
    for (const [x, z] of rect(-3, 22, 8, 8)) spire(kit, "floodStone", [x, 28, z], 1.3, 3.2);
    const front = 26.3;
    const flat = (points: readonly P2[], out: number) =>
      points.map(([u, v]) => [u - 3, v, front + out] as const);
    kit.near("lampWarm").face(flat(circle(0, 15.6, 1.5, 20), 0.06));
    kit.near("lineDark").line(
      [
        [-3, 15.6, front + 0.15],
        [-3, 16.7, front + 0.15],
      ],
      0.08,
    );
    kit.near("lineDark").line(
      [
        [-3, 15.6, front + 0.15],
        [-2.2, 15.3, front + 0.15],
      ],
      0.08,
    );
    kit.near("leadedAmber").face(flat(arch(0, 20, 2.4, 23.4, 25.6, 5), 0.05));
    kit.near("bronzeDark").face(flat(arch(0, 0, 3, 3.4, 5.6, 6), 0.07));
    kit.near("floodStone").face(flat(arch(0, 0, 4.2, 3.6, 6.8, 6), 0.03));
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        const z = -20 + i * 7;
        kit.near(brick).box([-3 + s * 11.3, 2, z - 3.5], [1.2, 20, 1.1]);
        const ring = arch(0, 2, 2.2, 8.4, 11, 5);
        kit
          .near("warmWindow")
          .face(
            (s > 0 ? ring.toReversed() : ring).map(([u, v]) => [-3 + s * 11.06, v, z + u] as const),
          );
      }
  },
};

/** Roofs that sweep up at their corners, one over the other. */
function pagoda(kit: Kit, x: number, z: number, y: number, size: number, tiers: number): number {
  let [w, h] = [size, y];
  for (let t = 0; t < tiers; t++) {
    kit.both("floodRed").walls(rect(x, z, w * 0.72, w * 0.72), { from: h, to: h + 3 });
    for (const [cx, cz] of rect(x, z, w * 0.72, w * 0.72))
      kit.near("gold").box([cx, h + 1.5, cz], [0.28, 3, 0.28]);
    kit
      .near("lampWarm")
      .box([x, h + 1.5, z], [w * 0.73, 1.2, w * 0.36])
      .box([x, h + 1.5, z], [w * 0.36, 1.2, w * 0.73]);
    h += 3;
    const rows = 4;
    for (let side = 0; side < 4; side++) {
      const [c, s] = [
        Math.round(Math.cos((side * Math.PI) / 2)),
        Math.round(Math.sin((side * Math.PI) / 2)),
      ];
      const at = (u: number, r: number) => {
        const k = r / rows;
        const out = (w / 2) * (1.12 - 0.72 * k);
        const lift = 2.1 * k ** 1.7 + (1 - k) * 1.1 * Math.abs(u) ** 3;
        return [x + c * u * out - s * out, h + lift, z + s * u * out + c * out] as const;
      };
      const sheet = Array.from({ length: rows + 1 }, (_, r) =>
        Array.from({ length: 9 }, (__, i) => at(i / 4 - 1, r)),
      );
      kit.both("jade").grid(sheet);
      kit.near("jade").grid(sheet.toReversed());
      kit.near("lineLampWarm").line(sheet[0]!, 0.07);
    }
    h += 2;
    w *= 0.74;
  }
  spire(kit, "gold", [x, h, z], 0.9, 3.6, 6);
  return h;
}
/** The corner of Grant Avenue: two houses of 1908 with towers like pagodas, edged with lamps. */
export const chinatownCorner: Model = {
  id: "chinatown-corner",
  marks: [12],
  at: [1154, 31, -347],
  bearing: GRID,
  far: 700,
  build(kit) {
    // North and south of California Street, which passes between them.
    for (const [z, d, side] of [
      [-22, 17, 1],
      [22.6, 19, -1],
    ] as const) {
      const [x, w] = [0, 27];
      kit.both("brickPale").walls(rect(x, z, w, d), { from: -8, to: 13 });
      kit.near("lampWarm").walls(rect(x, z, w + 0.2, d + 0.2), { from: 0.6, to: 3, top: false });
      for (const y of [3.6, 13]) {
        kit.near("jade").walls(rect(x, z, w + 1.6, d + 1.6), {
          from: y,
          to: y + 0.9,
          into: rect(x, z, w + 0.2, d + 0.2),
          bottom: true,
        });
        kit.near("lineLampWarm").line(
          [...rect(x, z, w + 1.7, d + 1.7), rect(x, z, w + 1.7, d + 1.7)[0]!].map(
            ([a, b]) => [a, y, b] as const,
          ),
          0.06,
        );
      }
      for (let i = 0; i < 6; i++)
        kit
          .near("floodRed")
          .box([x - w / 2 + 2 + i * 4.6, 8, z + (side * d) / 2 + side * 0.15], [0.5, 9, 0.4]);
      pagoda(kit, x + w / 2 - 4, z + side * (d / 2 - 4), 13.4, 9, side > 0 ? 3 : 2);
    }
    // Lanterns over Grant Avenue, on both sides of the crossing.
    for (const z of [-24, -34, -44, 25, 35, 45]) {
      const [a, b] = [14, 29];
      const at = (t: number) => [a + (b - a) * t, 7.4 - 5 * t * (1 - t), z] as const;
      kit.near("lineDark").line([0, 0.25, 0.5, 0.75, 1].map(at), 0.02);
      for (let i = 1; i < 7; i++) {
        const [x, y] = at(i / 7);
        kit.near("lampRed").lathe(
          [x, y - 0.75, z],
          [
            [0, 0.12],
            [0.12, 0.3],
            [0.35, 0.38],
            [0.58, 0.3],
            [0.7, 0.12],
          ],
          8,
        );
      }
    }
  },
};
