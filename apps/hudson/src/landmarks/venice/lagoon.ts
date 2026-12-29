/** Out in the lagoon: the towers of Burano and Torcello, the airfield of the Lido. */
import type { V3 } from "@vektor/shell";
import { inset } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { BRICK, campanile, hall, lengthOf, TILES, turned, WHITE, windows } from "./parts";

/** 1.83 m over the height of the tower. */
const leaning = (p: V3): V3 => [p[0] + p[1] * 0.035, p[1], p[2]];
const burano: Model = {
  id: "burano",
  marks: [12],
  at: [6129.1, 1.2, -3778.2],
  bearing: 337.4,
  build(kit) {
    const lean = leaner(kit);
    lean(BRICK, rect(0, 0, 6.6, 6.6), -2, 34);
    lean(WHITE, rect(0, 0, 7.4, 7.4), 34, 34.7);
    lean(BRICK, rect(0, 0, 6.4, 6.4), 34.7, 36);
    lean(WHITE, rect(0, 0, 6.8, 6.8), 41.6, 42.4);
    for (const [x, z] of rect(0, 0, 5.5, 5.5)) lean(BRICK, rect(x, z, 1.1, 1.1), 36, 41.6);
    for (const [x, z] of [
      [0, 2.75],
      [0, -2.75],
      [2.75, 0],
      [-2.75, 0],
    ] as const)
      lean(WHITE, rect(x, z, 0.5, 0.5), 36, 41.6);
    lean("bronzeDark", circle(0, 0, 0.9, 8), 37.4, 39);
    lean(BRICK, circle(0, 0, 2.5, 8, Math.PI / 8), 42.4, 45.6);
    lean(WHITE, circle(0, 0, 2.8, 8, Math.PI / 8), 45.6, 46.1);
    lean(BRICK, circle(0, 0, 2.6, 8, Math.PI / 8), 46.1, 52, circle(0, 0, 0.1, 8, Math.PI / 8));
    for (const k of [-1, 1])
      for (const i of [-2.7, -0.9, 0.9, 2.7]) {
        lean(BRICK, rect(i, k * 3.35, 0.7, 0.3), -1, 33.8);
        lean(BRICK, rect(k * 3.35, i, 0.3, 0.7), -1, 33.8);
      }
    for (const y of [6, 13, 20, 27]) lean("steelDark", rect(0, 0, 0.5, 6.75), y, y + 1.3);
    // An angel turns with the wind.
    kit.near("lineDark").line([leaning([0, 52, 0]), leaning([0, 55, 0])], 0.08);
    kit.near("gold").box(leaning([0.3, 54, 0]), [0.9, 1, 0.12]);
    kit.solid([0, 0, 0], leaning([0, 52, 0]), 6.4);
  },
};
type Stuff = Parameters<Kit["both"]>[0];
const lay = (p: P2, y: number): P2 => {
  const [x, , z] = leaning([p[0], y, p[1]]);
  return [x, z];
};
const leaner =
  (kit: Kit) =>
  (stuff: Stuff, o: P2[], from: number, to: number, into: P2[] = o): void =>
    void kit.both(stuff).walls(
      o.map((p) => lay(p, from)),
      { from, to, into: into.map((p) => lay(p, to)), bottom: true },
    );

const torcello: Model = {
  id: "torcello",
  marks: [13],
  at: [6195, 1, -5367],
  bearing: 297.3,
  build(kit) {
    // The cathedral: a high nave between low aisles, one of the oldest churches of the lagoon.
    const pale = "floodSandstoneDim";
    hall(kit, [0, 0, -1], 0, { wide: 26.4, long: 37, eaves: 7.6, rise: 7, wall: pale });
    hall(kit, [0, 0, -1.5], 0, { wide: 12.4, long: 39, eaves: 13.4, rise: 3.4, wall: pale });
    kit.both(pale).lathe(
      [0, 0, 18],
      [
        [-2, 5.2],
        [10, 5.2],
      ],
      14,
    );
    kit.both(TILES).lathe(
      [0, 10, 18],
      [
        [0, 5.7],
        [2.6, 0.2],
      ],
      14,
    );
    for (const k of [-1, 1]) {
      const [a, b]: [P2, P2] =
        k > 0
          ? [
              [6.2, -20],
              [6.2, 17],
            ]
          : [
              [-6.2, 17],
              [-6.2, -20],
            ];
      windows(kit, a, b, 0, WHITE, {
        n: 9,
        long: lengthOf(a, b),
        wide: 0.9,
        foot: 11.2,
        spring: 12.3,
        top: 12.8,
        frame: 0.15,
      });
      kit.near(pale).box([k * 4.4, 6.6, -21.2], [1, 13, 0.6]);
    }
    // Porch before it.
    kit.near(TILES).facing(
      [
        [-15, 4.4, -26],
        [15, 4.4, -26],
        [15, 6.6, -20.6],
        [-15, 6.6, -20.6],
      ],
      [0, 1, -0.4],
    );
    for (let i = 0; i < 9; i++) kit.near(WHITE).box([-14 + i * 3.5, 2.2, -25.4], [0.5, 4.4, 0.5]);
    // Santa Fosca: a cross in a ring of eight sides of arches, round on top.
    const [p] = turned([[-46.4, 20.4]], 297.3) as [P2];
    const eight = (r: number): P2[] => circle(p[0], p[1], r, 8, Math.PI / 8);
    kit.both(TILES).walls(eight(12.6), { from: 4, to: 6.6, into: eight(8.4), bottom: true });
    for (const [i, a] of eight(11.8).entries()) {
      const b = eight(11.8)[(i + 1) % 8]!;
      for (const t of [0, 0.33, 0.66])
        kit.near(WHITE).lathe(
          [a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t],
          [
            [0, 0.3],
            [4, 0.25],
          ],
          6,
        );
    }
    kit.both(BRICK).walls(eight(8.6), { from: -2, to: 8, top: false });
    for (const yaw of [0, Math.PI / 2])
      hall(kit, [p[0], 0, p[1]], yaw, { wide: 9.4, long: 18, eaves: 8.4, rise: 2.2, wall: BRICK });
    kit.both(BRICK).lathe(
      [p[0], 9, p[1]],
      [
        [0, 5],
        [3.4, 5],
      ],
      20,
    );
    kit.both(TILES).lathe(
      [p[0], 12.4, p[1]],
      [
        [0, 5.5],
        [3, 0.2],
      ],
      20,
    );
    // Its bell tower stands apart to the east: seen from the sea for a thousand years.
    const [t] = turned([[25.8, 25.2]], 297.3) as [P2];
    const at: V3 = [t[0], 0, t[1]];
    campanile(kit, at, 0, {
      side: 8.4,
      shaft: 39,
      belfry: 47,
      wall: BRICK,
      bells: BRICK,
      arches: 4,
      lesenes: 4,
    });
    for (const [y, o] of [
      [38.9, 9.5],
      [47.3, 9.6],
    ] as const)
      kit.near(WHITE).box([at[0], y, at[2]], [o, 0.4, o]);
    kit.both(BRICK).box([at[0], 48.8, at[2]], [7.8, 2.6, 7.8]);
    kit.both(TILES).walls(rect(at[0], at[2], 8.4, 8.4), {
      from: 50,
      to: 53,
      into: rect(at[0], at[2], 0.2, 0.2),
    });
    kit.solid([at[0], 0, at[2]], [at[0], 51, at[2]], 8.4);
  },
};

/** The grass runway of the Lido, metres from the airfield's house. */
const RUNWAY: readonly [P2, P2] = [
  [138, -15],
  [939, -600],
];

const nicelli: Model = {
  id: "lido-airfield",
  marks: [14],
  at: [3295, 1.4, 2646],
  far: 1500,
  build(kit) {
    const o: P2[] = [
      [9.8, -35.4],
      [-20.5, 24.7],
      [-15.5, 27],
      [-11.6, 31.7],
      [-7.7, 32.3],
      [-5.7, 30.4],
      [6.9, 5],
      [12.4, -9.7],
      [21.2, -29.1],
    ];
    kit.both(WHITE).walls(o, { from: -2, to: 8.6 });
    kit.near("marble").walls(inset(o, -0.4), { from: 8.2, to: 9, bottom: true });
    kit.near("marble").walls(inset(o, -0.15), { from: 4.3, to: 4.7, bottom: true });
    kit.both("roofPale").flat(inset(o, 0.6), 9.05);
    const [a, b]: [P2, P2] = [
      [21.2, -29.1],
      [-5.7, 30.4],
    ];
    const long = lengthOf(a, b);
    windows(kit, a, b, 0, "marble", {
      n: 15,
      long,
      wide: 2,
      foot: 0.4,
      spring: 3.4,
      top: 3.41,
      frame: 0.2,
      steps: 1,
    });
    windows(kit, a, b, 0, "marble", {
      n: 15,
      long,
      wide: 2,
      foot: 5.4,
      spring: 7.4,
      top: 7.41,
      frame: 0.2,
      steps: 1,
    });
    const [c, d]: [P2, P2] = [
      [-20.5, 24.7],
      [9.8, -35.4],
    ];
    windows(kit, c, d, 0, "marble", {
      n: 16,
      long: lengthOf(c, d),
      wide: 1.8,
      foot: 5.4,
      spring: 7.3,
      top: 7.31,
      frame: 0.2,
      steps: 1,
    });
    windows(kit, c, d, 0, "marble", {
      n: 16,
      long: lengthOf(c, d),
      wide: 1.8,
      foot: 1,
      spring: 3.3,
      top: 3.31,
      frame: 0.2,
      steps: 1,
    });
    // Round bay to the field, and the glass room of the tower over it.
    const [x, z] = [8.6, -3.2];
    kit.both(WHITE).lathe(
      [x, 0, z],
      [
        [-2, 5],
        [9.4, 5],
        [9.5, 5.4],
        [10, 5.4],
      ],
      24,
    );
    kit.both(WHITE).flat(circle(x, z, 5.4, 24), 10);
    kit.near("glass").lathe(
      [x, 5.2, z],
      [
        [0, 5.06],
        [2.4, 5.06],
      ],
      24,
    );
    kit.near("glass").lathe(
      [x, 0.6, z],
      [
        [0, 5.06],
        [2.8, 5.06],
      ],
      24,
    );
    kit.both(WHITE).walls(circle(x, z, 2.6, 8, Math.PI / 8), { from: 10, to: 11.6 });
    kit.both("lampWindow").walls(circle(x, z, 2.7, 8, Math.PI / 8), {
      from: 11.6,
      to: 13.8,
      into: circle(x, z, 3.1, 8, Math.PI / 8),
    });
    kit
      .both("roofPale")
      .walls(circle(x, z, 3.5, 8, Math.PI / 8), { from: 13.8, to: 14.2, bottom: true });
    kit.near("lineWhite").line(
      [
        [x, 14, z],
        [x, 19, z],
      ],
      0.06,
    );
    // Apron, three small aircraft would stand here; the windsock beside it.
    const sock: V3 = [62, 0, -34];
    kit.near("steelWhite").bar(sock, [sock[0], 7, sock[2]], 0.18);
    const cloth = Array.from({ length: 5 }, (_, i): V3 => [
      sock[0] + 0.2 + i * 0.9,
      6.7 - i * 0.12,
      sock[2] - i * 0.25,
    ]);
    cloth
      .slice(1)
      .forEach((p, i) =>
        kit.near(i % 2 ? "white" : "steelOrange").bar(cloth[i]!, p, 1 - i * 0.14, 1 - i * 0.14),
      );
    kit.near("white").walls(circle(sock[0], sock[2], 5, 20), { from: 0, to: 0.12 });
    kit.near("lawn").flat(circle(sock[0], sock[2], 4.2, 20), 0.14);
    // White cones on both sides of the strip, 48 m off its line.
    const [p, q] = RUNWAY;
    const l = lengthOf(p, q);
    const [u, v] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    for (let i = 0; i <= 12; i++)
      for (const k of [-48, 48]) {
        const [cx, cz] = [p[0] + (u * l * i) / 12 - v * k, p[1] + (v * l * i) / 12 + u * k];
        kit
          .both("white")
          .walls(rect(cx, cz, 1.6, 1.6), { from: -0.3, to: 1.3, into: rect(cx, cz, 0.15, 0.15) });
      }
  },
};

export const LAGOON: readonly Model[] = [burano, torcello, nicelli];
