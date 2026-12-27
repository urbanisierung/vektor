/** The Forum and Trajan's forum: single columns and temple fronts that still stand, Hadrian's temple of Venus and Rome, Trajan's column. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { group } from "../../paris/models/parts";

type StuffName = Parameters<Kit["near"]>[0];

/** A column of one stone: foot, shaft, capital. Cheaper than those of the buildings. */
export function shaft(
  kit: Kit,
  stuff: StuffName,
  [x, y, z]: V3,
  high: number,
  r: number,
  cap: StuffName = stuff,
  sides = 8,
): void {
  kit.near(cap).box([x, y + r * 0.3, z], [r * 2.8, r * 0.6, r * 2.8], false);
  kit.near(stuff).lathe(
    [x, y, z],
    [
      [r * 0.6, r],
      [high - r * 2, r * 0.84],
    ],
    sides,
  );
  kit.near(cap).lathe(
    [x, y, z],
    [
      [high - r * 2, r * 0.9],
      [high - r * 0.5, r * 1.45],
    ],
    sides,
  );
  kit.near(cap).box([x, y + high - r * 0.25, z], [r * 3, r * 0.5, r * 3]);
}

/** A temple's front: columns (`at`, in x and z) on a podium, a beam along the runs named by their ends. */
function ruin(
  kit: Kit,
  {
    podium,
    high,
    at,
    beams,
    stone,
  }: {
    podium: [w: number, h: number, d: number];
    high: number;
    at: P2[];
    beams: [number, number][];
    stone: StuffName;
  },
): void {
  const [w, h, d] = podium;
  kit.near("floodBrickDim").box([0, h / 2 - 1, 0], [w, h + 2, d], false);
  kit.near("floodStoneMid").box([0, h, 0], [w + 0.8, 0.6, d + 0.8]);
  for (const [x, z] of at) shaft(kit, stone, [x, h, z], high, 0.75, "floodCream", 10);
  for (const [i, j] of beams) {
    const [a, b] = [at[i]!, at[j]!];
    const run = (y: number, wide: number, tall: number, stuff: StuffName): void => {
      kit.near(stuff).bar([a[0], h + high + y, a[1]], [b[0], h + high + y, b[1]], wide, tall, true);
    };
    run(0.5, 1.7, 1, "floodCream");
    run(1.5, 1.4, 1, "floodStoneDim");
    run(2.3, 2.3, 0.6, "floodCream");
  }
  kit.far("floodCream").box([0, h + high, 0], [w * 0.8, 2, 1.5]);
  for (const [x, z] of at) kit.far(stone).box([x, h + high / 2, z], [1.4, high, 1.4], false);
}

/** Saturn: six grey and red granite columns in front, one behind at each end, and the frieze. */
const saturn: Model = {
  id: "forum-saturn",
  at: [470, 18, 300],
  bearing: 40,
  far: 700,
  build(kit) {
    const at: P2[] = [-10, -6, -2, 2, 6, 10].map((x): P2 => [x, -5]);
    at.push([-10, 0], [10, 0]);
    ruin(kit, {
      podium: [24, 5, 16],
      high: 11,
      at,
      beams: [
        [0, 5],
        [0, 6],
        [5, 7],
      ],
      stone: "floodStoneMid",
    });
  },
};

/** Castor and Pollux: three Corinthian columns, tall and white, with their piece of the beam. */
const castor: Model = {
  id: "forum-castor",
  at: [540, 18, 350],
  bearing: 30,
  far: 700,
  build(kit) {
    const at: P2[] = [
      [-4, 0],
      [0, 0],
      [4, 0],
    ];
    ruin(kit, { podium: [16, 7, 12], high: 14.5, at, beams: [[0, 2]], stone: "floodMarble" });
  },
};

/** Antoninus and Faustina: the porch of green marble columns, the inscription over it, the dark cella behind. */
const antoninus: Model = {
  id: "forum-antoninus",
  at: [482, 18.4, 262],
  bearing: 40,
  far: 700,
  build(kit) {
    const at: P2[] = [-10, -6, -2, 2, 6, 10].map((x): P2 => [x, -7]);
    at.push([-10, -3], [10, -3]);
    ruin(kit, {
      podium: [24, 4, 18],
      high: 14,
      at,
      beams: [
        [0, 5],
        [0, 6],
        [5, 7],
      ],
      stone: "floodStoneMid",
    });
    // The cella of brick and blocks, its door lit.
    kit.near("floodBrick").walls(rect(0, 4, 21, 10), { from: 4, to: 19 });
    kit.near("floodStone").box([0, 19.3, 4], [22, 0.7, 11]);
    kit.near("warmWindow").box([0, 8.5, -1.1], [3.6, 9, 0.2]);
    kit.near("floodStone").box([0, 13.4, -1.2], [5, 0.6, 0.4]);
    kit.far("floodBrick").box([0, 11, 4], [21, 15, 10]);
  },
};

// ---------------------------------------------------------------- Venus and Rome

const venusRoma: Model = {
  id: "venus-roma",
  marks: [4],
  at: [771, 22, 546],
  bearing: 21,
  far: 900,
  build(kit) {
    // The platform, its edge and the steps.
    kit.both("floodStoneDim").walls(rect(0, 0, 112, 68), { from: -3, to: 2.4 });
    for (const [from, to, out] of [
      [2.4, 3, 0.8],
      [0.2, 0.7, 1.6],
    ] as const)
      for (const side of [-1, 1]) {
        kit
          .near("floodStoneMid")
          .box([0, (from + to) / 2, side * (34 + out / 2)], [112 + out * 2, to - from, out]);
        kit
          .near("floodStoneMid")
          .box([side * (56 + out / 2), (from + to) / 2, 0], [out, to - from, 68]);
      }
    // Grey granite columns in their rows along both long sides, some whole, some stumps.
    for (const side of [-1, 1])
      for (let i = 0; i < 22; i++) {
        const x = -50 + i * 4.7;
        const whole = (i * 7 + side + 9) % 6 !== 0;
        const high = whole ? 9.4 : 2 + ((i * 3) % 4);
        for (const z of i % 3 ? [30] : [30, 25.5]) {
          shaft(
            kit,
            "floodStoneMid",
            [x, 2.4, side * z],
            high,
            0.7,
            whole ? "floodStone" : "floodStoneMid",
          );
          kit.far("floodStoneMid").box([x, 2.4 + high / 2, side * z], [1.3, high, 1.3], false);
        }
      }
    // The two cellas back to back, each with its apse and the coffered half dome: one looks to the Colosseum, one to the Forum.
    for (const dir of [1, -1] as const) {
      const y = 2.4;
      const R = 8.6;
      const at = (a: number, r: number, h: number): V3 => [
        dir * (2 - Math.cos(a) * r),
        y + h,
        Math.sin(a) * r,
      ];
      const n = 12;
      for (let i = 0; i < n; i++) {
        const [a, b] = [-Math.PI / 2 + (Math.PI * i) / n, -Math.PI / 2 + (Math.PI * (i + 1)) / n];
        const mid = (a + b) / 2;
        const inwards: V3 = [dir * Math.cos(mid), 0, -Math.sin(mid)];
        kit
          .near("floodBrick")
          .facing([at(a, R, 0), at(b, R, 0), at(b, R, 10), at(a, R, 10)], inwards);
        kit
          .near("floodStone")
          .facing(
            [
              at(a, R - 0.25, 9.3),
              at(b, R - 0.25, 9.3),
              at(b, R - 0.25, 10.2),
              at(a, R - 0.25, 10.2),
            ],
            inwards,
          );
        // Niches.
        if (i % 2)
          kit
            .near("archGlow")
            .facing(
              [at(a, R - 0.1, 2), at(b, R - 0.1, 2), at(b, R - 0.1, 6), at(a, R - 0.1, 6)],
              inwards,
            );
        // The half dome in rings, a sunk coffer in each field.
        for (let j = 0; j < 4; j++) {
          const [p, q] = [(Math.PI * j) / 10, (Math.PI * (j + 1)) / 10];
          const on = (s: number, t: number, r: number): V3 =>
            at(s, Math.cos(t) * r, 10 + Math.sin(t) * r);
          const down: V3 = [dir * Math.cos(mid), -0.6, -Math.sin(mid)];
          kit.near("floodOchre").facing([on(a, p, R), on(b, p, R), on(b, q, R), on(a, q, R)], down);
          const [s, t, u, v] = [a + (b - a) * 0.2, b - (b - a) * 0.2, p + 0.06, q - 0.06];
          kit
            .near("floodOchreDim")
            .facing(
              [on(s, u, R - 0.08), on(t, u, R - 0.08), on(t, v, R - 0.08), on(s, v, R - 0.08)],
              down,
            );
        }
        // The back of the apse: plain brick.
        kit
          .near("floodBrickDim")
          .facing(
            [at(a, R + 1.2, -0.4), at(b, R + 1.2, -0.4), at(b, R + 1.2, 16), at(a, R + 1.2, 16)],
            [-inwards[0], 0, -inwards[2]],
          );
        kit
          .near("floodBrick")
          .facing([at(a, R, 16), at(b, R, 16), at(b, R + 1.2, 16), at(a, R + 1.2, 16)], [0, 1, 0]);
      }
      // The cella's side walls, broken, and two porphyry columns at each.
      for (const side of [-1, 1]) {
        kit.near("floodBrick").box([dir * 8, y + 6.5, side * 9.4], [13, 13, 1.6]);
        kit.near("floodBrickDim").box([dir * 17.5, y + 3.5, side * 9.4], [6, 7, 1.6]);
        for (const x of [5, 9.5, 14, 18.5])
          shaft(kit, "floodBrick", [dir * x, y, side * 6.8], 6.5, 0.55, "floodCream");
      }
      kit.far("floodBrick").box([0, y + 7, 0], [20, 14, 20]);
    }
  },
};

// ---------------------------------------------------------------- Trajan

const trajan: Model = {
  id: "trajan",
  marks: [7],
  at: [354.1, 22.6, 21.3],
  bearing: 45,
  far: 900,
  build(kit) {
    // The pedestal with its eagles' garlands and the door.
    kit.near("floodStone").box([0, 0, 0], [7.6, 6, 7.6]);
    kit.near("floodStoneMid").box([0, 3.3, 0], [6.6, 0.7, 6.6]);
    kit.near("floodStone").box([0, 5, 0], [5.6, 3, 5.6]);
    kit.near("floodCream").box([0, 6.7, 0], [6.3, 0.5, 6.3]);
    for (const side of [-1, 1]) {
      kit.near("floodStoneDim").box([0, 5, side * 2.82], [3.6, 1.6, 0.05]);
      kit.near("floodStoneDim").box([side * 2.82, 5, 0], [0.05, 1.6, 3.6]);
    }
    const R = 1.9;
    kit.near("floodStoneMid").lathe(
      [0, 0, 0],
      [
        [6.9, 2.6],
        [8, 2.05],
        [8.2, R],
        [33, R * 0.87],
      ],
      16,
    );
    // The band of reliefs that winds 22 times around it.
    const turns = 20;
    const at = (t: number, up: number): V3 => {
      const a = t * Math.PI * 2;
      const y = 8.2 + (t / turns) * 23.6 + up;
      const r = R * (1 - (0.13 * (y - 8.2)) / 24.8) + 0.05;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    for (let i = 0; i < turns * 10; i++) {
      const [a, b] = [i / 10, (i + 1) / 10];
      const out: V3 = [Math.cos((a + b) * Math.PI), 0, Math.sin((a + b) * Math.PI)];
      kit.near("floodCream").facing([at(a, 0), at(b, 0), at(b, 0.62), at(a, 0.62)], out);
      kit.near("floodStoneDim").facing([at(a, 0.62), at(b, 0.62), at(b, 0.82), at(a, 0.82)], out);
    }
    kit.near("floodCream").lathe(
      [0, 0, 0],
      [
        [33, R * 0.9],
        [34.2, 2.5],
      ],
      12,
    );
    kit.near("floodCream").box([0, 34.5, 0], [5, 0.6, 5]);
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      kit.near("floodStoneMid").box([x * 2.2, 35.3, z * 2.2], [0.25, 1.2, 0.25]);
    kit.near("floodStone").lathe(
      [0, 34.8, 0],
      [
        [0, 1.3],
        [2.4, 1.15],
        [2.9, 0.5],
      ],
      12,
    );
    group(kit, [0, 37.7, 0], [1.4, 4.3, 0.8], 1, "floodCopper");
    kit.far("floodStoneMid").box([0, 20, 0], [3.4, 40, 3.4]);
  },
};

/** The Basilica Ulpia beside the column: rows of broken grey granite shafts on the old floor. */
const ulpia: Model = {
  id: "forum-ulpia",
  at: [373, 20.6, 45],
  bearing: 45,
  far: 700,
  build(kit) {
    kit.near("floodStoneDim").walls(rect(0, 3, 46, 26), { from: -1, to: 1.2 });
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 10; i++) {
        const k = (i * 5 + row * 3) % 7;
        if (k === 4) continue;
        const [x, z] = [-20 + i * 4.4, -6 + row * 8];
        const high = k < 3 ? 9 : 2.5 + k * 0.6;
        shaft(
          kit,
          k % 2 ? "floodMarbleDim" : "floodStoneMid",
          [x, 1.2, z],
          high,
          0.65,
          high === 9 ? "floodCream" : "floodStoneMid",
        );
        kit.far("floodStoneMid").box([x, 1.2 + high / 2, z], [1.2, high, 1.2], false);
      }
  },
};

export const FORUM: readonly Model[] = [saturn, castor, antoninus, venusRoma, trajan, ulpia];
