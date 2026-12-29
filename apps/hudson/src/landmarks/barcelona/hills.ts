/** On the hills behind the town: the church with the Ferris wheel, the mast with its hanging floors, Gaudí's park. */
import type { V3 } from "@vektor/shell";
import { inset, placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { column, figure, spire, turned, windows } from "../venice/parts";

const TURN = Math.PI * 2;

const TOP: V3 = [8243, 509, 3654];
const tibidabo: Model = {
  id: "tibidabo",
  marks: [8],
  at: TOP,
  bearing: 135,
  far: 2200,
  build(kit) {
    const [low, high]: [StuffName, StuffName] = ["gaudiOld", "floodRingMarble"];
    // The crypt, a castle of brown stone with two flights of steps up to its roof.
    const crypt: P2[] = [
      [-25, -20],
      [-12, -28],
      [12, -28],
      [25, -20],
      [25, 22],
      [14, 36],
      [-14, 36],
      [-25, 22],
    ];
    kit.both(low).walls(crypt, { from: -14, to: 17 });
    kit.near(low).walls(inset(crypt, -0.8), { from: 15.4, to: 16.4, bottom: true });
    kit.near(high).walls(inset(crypt, -0.2), { from: 17, to: 18.2, top: false });
    kit.near(high).walls(inset(crypt, 0.6).toReversed(), { from: 17, to: 18.2, top: false });
    windows(kit, [-12, -28.1], [12, -28.1], 0, high, {
      n: 3,
      long: 24,
      wide: 4.6,
      foot: 0,
      spring: 6,
      top: 8.5,
      steps: 6,
    });
    kit.near("mosaic").box([0, 12, -28.2], [15, 3.4, 0.3]);
    for (const k of [-1, 1]) {
      for (let i = 0; i < 14; i++)
        kit
          .near("floodStone")
          .box([k * (16 + i * 1.1), 7.2 - i * 1.2, -30.5], [1.2, 18 - i * 0.1, 6.4], false);
      kit.near(low).bar([k * 15, 17.6, -33.8], [k * 31, 0.6, -33.8], 0.6, 1.4, true);
      kit.far(low).bar([k * 13, 8, -31], [k * 31, -8, -31], 6, 17, true);
    }
    // The church on the roof: a cross with a tower at each corner, one in the middle.
    kit.both(high).walls(rect(0, 3, 17, 40), { from: 17, to: 36 });
    kit.both(high).walls(rect(0, 3, 38, 16), { from: 17, to: 35 });
    kit.both(high).walls(rect(0, 3, 30, 30), { from: 17, to: 29 });
    for (const [x, z, yaw] of [
      [0, -17.2, 0],
      [19.2, 3, -Math.PI / 2],
      [0, 23.2, Math.PI],
      [-19.2, 3, Math.PI / 2],
    ] as const) {
      placed(kit.both(high), [x, 0, z], yaw, (s) =>
        s.plate(
          [
            [-8.4, 34],
            [8.4, 34],
            [0, 43],
          ],
          [],
          [0, 0, 0.6],
          [1, 0, 0],
          [0, 1, 0],
          1.4,
        ),
      );
      placed(kit.near("glass"), [x, 0, z], yaw, (s) => {
        s.facing(
          circle(0, 31, 3.6, 16).map(([u, y]): V3 => [u, y, -0.25]),
          [0, 0, -1],
        );
        for (const u of [-4.4, 0, 4.4])
          s.facing(
            arch(u, 18, 2.2, 23, 25.4, 4).map(([p, y]): V3 => [p, y, -0.25]),
            [0, 0, -1],
          );
      });
      placed(kit.near(high), [x, 0, z], yaw, (s) => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI;
          s.bar([0, 31, -0.5], [Math.cos(a) * 3.6, 31 + Math.sin(a) * 3.6, -0.5], 0.3);
          s.bar([0, 31, -0.5], [-Math.cos(a) * 3.6, 31 - Math.sin(a) * 3.6, -0.5], 0.3);
        }
        for (const u of [-8, 8]) spire(s, [u, 34, 0.4], 0.9, 7, 6);
      });
    }
    for (const x of [-12.5, 12.5])
      for (const z of [-9.5, 15.5]) {
        kit.both(high).walls(circle(x, z, 3, 8, Math.PI / 8), { from: 17, to: 43 });
        kit
          .near(high)
          .walls(circle(x, z, 3.5, 8, Math.PI / 8), { from: 42, to: 43.4, bottom: true });
        spire(kit.both(high), [x, 43, z], 2.7, 10, 8);
        figure(kit.near("bronzeDark"), [x, 52.6, z], 3);
        for (let i = 0; i < 8; i++)
          placed(kit.near("black"), [x, 0, z], (i / 8) * TURN, (s) =>
            s.facing(
              arch(0, 35, 1, 39.4, 40.6, 3).map(([u, y]): V3 => [u, y, -2.85]),
              [0, 0, -1],
            ),
          );
      }
    kit.both(high).walls(circle(0, 3, 6.6, 8, Math.PI / 8), { from: 30, to: 50 });
    for (let i = 0; i < 8; i++) {
      placed(kit.near("glass"), [0, 0, 3], (i / 8) * TURN, (s) =>
        s.facing(
          arch(0, 39, 2.4, 46, 48.4, 4).map(([u, y]): V3 => [u, y, -6.2]),
          [0, 0, -1],
        ),
      );
      const a = ((i + 0.5) / 8) * TURN;
      spire(kit.near(high), [Math.cos(a) * 6.4, 48, 3 + Math.sin(a) * 6.4], 0.8, 7, 6);
    }
    kit.both(high).walls(circle(0, 3, 5.4, 8, Math.PI / 8), {
      from: 50,
      to: 61,
      into: circle(0, 3, 1.7, 8, Math.PI / 8),
    });
    kit.both(high).walls(circle(0, 3, 2, 8), { from: 61, to: 63 });
    // The Sacred Heart, open arms over the town.
    const gilt = kit.both("bronze");
    figure(gilt, [0, 63, 3], 7.6);
    gilt.bar([-3.8, 68.2, 2.4], [3.8, 68.2, 2.4], 0.8, 0.9, true);
    kit.solid([0, 17, 3], [0, 36, 3], 38);
    kit.solid([0, 36, 3], [0, 70, 3], 9);
    wheel(kit);
  },
};

/** The wheel at the edge of the terrace, every cabin in another colour. */
function wheel(kit: Kit): void {
  const [at] = turned([[8322, 3650]], 135, [-TOP[0], -TOP[2]]) as [P2];
  const hub: V3 = [at[0], 14, at[1]];
  const [r, n] = [12, 20];
  const rim = (k: number, i: number, q = r): V3 => {
    const a = (i / n) * TURN;
    return [hub[0] + Math.cos(a) * q, hub[1] + Math.sin(a) * q, hub[2] + k];
  };
  const colours: StuffName[] = ["red", "steelOrange", "gold", "seatBlue", "jade"];
  for (const k of [-1.4, 1.4]) {
    for (let i = 0; i < n; i++) {
      kit.both("steelWhite").bar(rim(k, i), rim(k, i + 1), 0.4);
      kit.near("steelWhite").bar(rim(k, i, r - 2), rim(k, i + 1, r - 2), 0.25);
      kit.near("lineWhite").line([hub, rim(k, i)], 0.07);
    }
    for (const s of [-1, 1])
      kit
        .both("steelRed")
        .bar([hub[0], hub[1], hub[2] + k * 1.8], [hub[0] + s * 7, -7, hub[2] + k * 3], 0.7);
  }
  for (let i = 0; i < n; i++) {
    const p = rim(0, i, r + 0.4);
    const shape = kit.both(colours[i % 5]!);
    shape.box([p[0], p[1] - 1.5, p[2]], [1.9, 1.7, 2]);
    kit.near("white").box([p[0], p[1] + 0.1, p[2]], [2.1, 0.25, 2.2]);
  }
  kit
    .near("red")
    .bar([hub[0], hub[1], hub[2] - 2.6], [hub[0], hub[1], hub[2] + 2.6], 1.8, 1.8, true);
  kit.both("concrete").box([hub[0], -8, hub[2]], [20, 9, 12]);
  kit.solid([hub[0] - 12, hub[1], hub[2]], [hub[0] + 12, hub[1], hub[2]], 5, 25);
}

const threeSided = (r: number, n: number, turn = 0): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    // Three sides that bulge.
    const a = (i / n) * TURN;
    const q = r * (0.86 + 0.14 * Math.cos(3 * a));
    return [Math.cos(a + turn) * q, Math.sin(a + turn) * q];
  });
/** 288 metres: a stalk of concrete four and a half metres thick, thirteen floors that hang on it, a mast; three pairs of ropes. */
const collserola: Model = {
  id: "torre-de-collserola",
  marks: [9],
  at: [7864.6, 433, 4191.2],
  far: 3000,
  build(kit) {
    kit.both("concrete").lathe(
      [0, 0, 0],
      [
        [-15, 2.9],
        [0, 2.5],
        [82, 2.25],
        [205, 1.6],
      ],
      12,
    );
    kit.both("floodSteelWhite").lathe(
      [0, 205, 0],
      [
        [0, 1.4],
        [40, 1.3],
        [40.1, 0.8],
        [83, 0.55],
      ],
      8,
    );
    kit.both("concrete").walls(circle(0, 0, 21, 20), { from: -16, to: 3 });
    kit.both("glass").walls(circle(0, 0, 13, 16), { from: 3, to: 7.5 });
    kit.near("steelPale").walls(circle(0, 0, 14, 16), { from: 7.5, to: 8.1, bottom: true });
    const [from, step] = [84, 5.4];
    for (let i = 0; i <= 13; i++) {
      const y = from + i * step;
      const r = i === 0 || i === 13 ? 13.4 : 15.4;
      kit
        .near("steelPale")
        .walls(threeSided(r, 24), { from: y - 0.45, to: y + 0.45, bottom: true });
      if (i % 3 === 0)
        kit.far("steelPale").walls(threeSided(r, 9), { from: y - 0.8, to: y + 0.8, bottom: true });
      // Some floors are closed, one of them is the gallery for visitors; on the others stand dishes.
      if ([1, 2, 5, 6, 10].includes(i))
        kit
          .both(i === 6 ? "glass" : "steelGrey")
          .walls(threeSided(r - 1.6, 12), { from: y, to: y + step, top: false });
      else if (i < 13)
        for (let k = 0; k < 6; k++) {
          const a = k * 1.047 + i;
          const p: V3 = [Math.cos(a) * 11.4, y + 2.6, Math.sin(a) * 11.4];
          kit.near("white").bar(p, [p[0] * 1.09, p[1], p[2] * 1.09], 3, 3, true);
        }
    }
    const rim = threeSided(15.2, 12);
    for (const [x, z] of rim)
      kit.both("steelWhite").bar([x, from, z], [x, from + 13 * step, z], 0.45);
    for (let i = 0; i < 13; i++)
      rim.forEach(([x, z], k) => {
        const [u, w] = rim[(k + 1) % 12]!;
        kit.near("lineWhite").line(
          [
            [x, from + (i + (k % 2)) * step, z],
            [u, from + (i + 1 - (k % 2)) * step, w],
          ],
          0.1,
        );
      });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TURN;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const drop = [2, -22, -20][k]!;
      for (const d of [-1.1, 1.1]) {
        const p: V3 = [c * 15 - s * d, from + 1, s * 15 + c * d];
        kit.both("lineGrey").line([p, [c * 122 - s * d, drop, s * 122 + c * d]], 0.16);
        kit.both("lineGrey").line(
          [
            [c * 15 - s * d, from + 13 * step, s * 15 + c * d],
            [0, 236, 0],
          ],
          0.13,
        );
      }
      kit.both("concrete").box([c * 122, drop - 4, s * 122], [9, 9, 9]);
      kit.solid([c * 15, from, s * 15], [c * 122, drop, s * 122], 3);
    }
    for (const y of [214, 226, 240, 256])
      kit.near("steelWhite").lathe(
        [0, y, 0],
        [
          [0, 1.4],
          [0.1, 2.8],
          [1, 2.8],
          [1.1, 1.3],
        ],
        10,
      );
    for (const y of [160, 245, 287]) kit.near("lineLampRed").lamp([0, y, 2.9], 0.4);
    kit.solid([0, 0, 0], [0, 84, 0], 8);
    kit.solid([0, 84, 0], [0, 155, 0], 28);
    kit.solid([0, 155, 0], [0, 288, 0], 6);
  },
};

const GARDEN: V3 = [11059.3, 150, 4561.4];
const toGarden = (x: number, z: number): P2 => turned([[x, z]], 135, [-GARDEN[0], -GARDEN[2]])[0]!;
/** The hall of columns under the terrace with its long bench of broken tiles, the steps with the salamander, two houses like cakes at the gate. */
const guell: Model = {
  id: "park-guell",
  marks: [10],
  at: GARDEN,
  bearing: 135,
  far: 1000,
  build(kit) {
    const edge: P2[] = [];
    const n = 15;
    // The bench winds in bays along three sides.
    for (let i = 0; i <= n * 8; i++) {
      const t = i / (n * 8);
      const a = Math.PI * (1 - t);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [x, z] = [24 * Math.sign(c) * Math.abs(c) ** 0.55, -21 * s ** 0.55 + 12];
      const wave = 1 + 0.045 * Math.sin(t * n * TURN);
      edge.push([x * wave, (z - 12) * wave + 12]);
    }
    const plate: P2[] = [...edge, [24, 44], [-24, 44]];
    kit.both("floodCream").walls(plate, { from: 7.4, to: 10.6, bottom: true });
    kit.both("floodYellow").flat(inset(plate, 1.4), 10.7);
    const colours: StuffName[] = ["white", "mosaic", "seatBlue", "white", "jade", "white", "red"];
    edge.slice(1).forEach(([x, z], i) => {
      const [u, w] = edge[i]!;
      kit.near(colours[(i * 5 + (i >> 2)) % 7]!).bar([u, 11.4, w], [x, 11.4, z], 0.7, 1.7);
    });
    // 86 columns in truth; one sees the first rows.
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 9 - (r === 0 ? 2 : 0); i++) {
        const x = (i - (r === 0 ? 3 : 4)) * 4.8;
        column(kit.near("floodCream"), [x, 0, -5.6 + r * 5], 7.5, 0.68, 9);
      }
    kit.both("black").walls(rect(0, 26, 44, 32), { from: -4, to: 7.4 });
    kit.far("floodCream").walls(rect(0, 8, 40, 14), { from: 0, to: 7.4 });
    kit.both("floodStoneMid").walls(rect(0, 8, 46, 34), { from: -8, to: 0 });
    // Two flights around the fountains, walls in a chequer of white and colour.
    for (let i = 0; i < 24; i++)
      for (const k of [-1, 1])
        kit
          .near("floodStone")
          .box([k * 5.4, -0.2 - i * 0.24, -12 - i * 1.05], [6, 0.6, 1.1], false);
    for (const x of [-9.2, -2, 2, 9.2])
      for (let i = 0; i < 12; i++)
        kit
          .near((i + (x > 0 ? 1 : 0)) % 2 ? "white" : "mosaic")
          .box([x, 0.4 - i * 0.48, -12.4 - i * 2.1], [0.8, 2.6, 2.1]);
    kit.far("floodStone").bar([0, -0.5, -11], [0, -6, -36], 19, 1.4, true);
    kit.near("jade").bars(
      [
        [0, -1.6, -24],
        [0.5, -1, -22.6],
        [-0.3, -0.4, -21],
      ],
      1,
      0.7,
    );
    const [gate] = [toGarden(11113, 4601)];
    const [shop] = [toGarden(11075.5, 4613)];
    cake(kit, [gate[0], -4, gate[1]], 5.6, false);
    cake(kit, [shop[0], -2, shop[1]], 6.4, true);
    // The wall to the street.
    for (const [a, b] of [
      [gate, [gate[0] - 34, gate[1] + 2]],
      [shop, [shop[0] + 24, shop[1] + 3]],
    ] as [P2, P2][]) {
      kit.near("gaudiOld").bar([a[0], -3, a[1]], [b[0], -2, b[1]], 0.9, 6);
      kit.near("white").bar([a[0], 0.2, a[1]], [b[0], 1.2, b[1]], 1.3, 0.6);
    }
  },
};
/** Walls of rubble, a roof like icing with a mushroom on it, on one of them a chequered tower with a cross. */
function cake(kit: Kit, [x, y, z]: V3, r: number, tower: boolean): void {
  const oval = (q: number, n = 20): P2[] =>
    circle(0, 0, q, n).map(([a, b]): P2 => [x + a * 1.35, z + b]);
  kit.both("gaudiOld").walls(oval(r, 12), { from: y - 4, to: y + 8, top: false });
  kit.near("white").walls(oval(r + 0.4), { from: y + 7.4, to: y + 8.6, bottom: true });
  const rings: [number, number][] = [
    [r + 0.5, 8.4],
    [r * 0.86, 10],
    [r * 0.62, 10.8],
    [r * 0.5, 12.6],
    [r * 0.24, 13.6],
  ];
  rings.slice(1).forEach(([q, up], i) => {
    const [p, low] = rings[i]!;
    kit
      .both(i % 2 ? "white" : "clayRoof")
      .walls(oval(p, 14), { from: y + low, to: y + up, into: oval(q, 14), top: i === 3 });
  });
  kit.near(tower ? "white" : "red").lathe(
    [x, y + 13, z],
    [
      [0, 0.5],
      [1.4, 0.5],
      [1.5, 1.6],
      [2.3, 1.2],
      [2.8, 0.05],
    ],
    10,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TURN;
    placed(
      kit.near("white"),
      [x + Math.cos(a) * r * 1.35, y, z + Math.sin(a) * r],
      -a - Math.PI / 2,
      (s) => s.box([0, 4.6, 0], [1.9, 2.4, 0.9]),
    );
    placed(
      kit.near("glass"),
      [x + Math.cos(a) * r * 1.35, y, z + Math.sin(a) * r],
      -a - Math.PI / 2,
      (s) => s.box([0, 4.6, 0], [1.2, 1.7, 1.1]),
    );
  }
  if (!tower) return;
  const at: P2 = [x + r * 1.1, z - r * 0.7];
  for (let i = 0; i < 11; i++) {
    const [y0, q] = [y + 8 + i * 1.45, 1.75 - i * 0.085];
    kit.both(i % 2 ? "white" : "seatBlue").lathe(
      [at[0], y0, at[1]],
      [
        [0, q],
        [1.45, q - 0.085],
      ],
      10,
    );
  }
  spire(kit.both("white"), [at[0], y + 23.9, at[1]], 0.75, 3.4, 8);
  kit.both("white").box([at[0], y + 28.4, at[1]], [0.4, 3, 0.4]);
  kit.both("white").box([at[0], y + 28.7, at[1]], [2.4, 0.5, 0.5]);
  kit.solid([at[0], y, at[1]], [at[0], y + 29, at[1]], 4);
}

export const HILLS: readonly Model[] = [tibidabo, collserola, guell];
