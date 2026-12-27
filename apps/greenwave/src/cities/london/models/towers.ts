/** The towers one knows by their outlines: glass, seen over the roofs. */
import type { Model } from "@vektor/hudson/landmarks/model";
import type { P2, V3 } from "@vektor/shell/shape";
import { spot } from "./kit";

const TAU = Math.PI * 2;

/** 310 m: eight splinters of glass that lean on each other and never meet. */
export const SHARD: Model = {
  id: "shard",
  marks: [9],
  at: [1771, 3.4, 343.4],
  bearing: 40,
  far: 1500,
  build(kit) {
    const s = spot(kit);
    // Where each splinter begins and ends around the foot, and how high it goes.
    const foot: P2[] = [
      [-31, -17],
      [-14, -31],
      [14, -31],
      [31, -17],
      [33, 12],
      [17, 29],
      [-13, 30],
      [-32, 13],
    ];
    const tops = [286, 304, 292, 306, 283, 300, 289, 298] as const;
    const apex = 330;
    const at = ([x, z]: P2, y: number, out = 1): V3 => {
      const k = (1 - y / apex) * out;
      return [x * k, y, z * k];
    };
    const core = foot.map(([x, z]): P2 => [x * 0.955, z * 0.955]);
    const shrink = (y: number): P2[] =>
      core.map(([x, z]): P2 => [x * (1 - y / apex), z * (1 - y / apex)]);
    s.both("curtainBlue").walls(shrink(0), { from: 0, to: 246, into: shrink(246), storey: 3.9 });
    s.near("steelWhite").walls(
      shrink(240).map(([x, z]): P2 => [x * 0.6, z * 0.6]),
      { from: 246, to: 296, into: shrink(296) },
    );
    foot.forEach((a, i) => {
      const b = foot[(i + 1) % foot.length]!;
      const gap = 0.045;
      const from: P2 = [a[0] + (b[0] - a[0]) * gap, a[1] + (b[1] - a[1]) * gap];
      const to: P2 = [b[0] - (b[0] - a[0]) * gap, b[1] - (b[1] - a[1]) * gap];
      const top = tops[i]!;
      const out: V3 = [a[0] + b[0], 12, a[1] + b[1]];
      const steps = 11;
      for (let k = 0; k < steps; k++) {
        const [y0, y1] = [18 + ((top - 18) * k) / steps, 18 + ((top - 18) * (k + 1)) / steps];
        const wide = Math.hypot(to[0] - from[0], to[1] - from[1]) / 12;
        const quad = [at(from, y0), at(to, y0), at(to, y1), at(from, y1)];
        const uv = [y0, y0, y1, y1].map((y, j): P2 => [
          (j === 0 || j === 3 ? 0 : 1) * wide * (1 - y / apex),
          -y / 15.6,
        ]);
        const n = facing(quad, out);
        s.near(y1 > 250 ? "clearGlass" : "curtainBlue").face(
          n ? quad : quad.toReversed(),
          n ? uv : uv.toReversed(),
        );
      }
      s.far("curtainBlue").facing([at(from, 18), at(to, 18), at(to, top), at(from, top)], out);
      for (const p of [from, to])
        s.near("linePale").line([at(p, 18, 1.002), at(p, top, 1.002)], 0.12);
    });
    // The open top, lit from inside.
    for (let y = 246; y < 294; y += 4) {
      const ring = shrink(y).map(([x, z]): V3 => [x, y, z]);
      s.near("lineWhite").line([...ring, ring[0]!], 0.09);
    }
    s.both("lampWhite").walls(
      shrink(262).map(([x, z]): P2 => [x * 0.55, z * 0.55]),
      { from: 250, to: 293, into: shrink(293).map(([x, z]): P2 => [x * 0.5, z * 0.5]) },
    );
    s.near("lineLampRed").lamp([0, 307, 0], 0.4);
    s.near("curtainBlue").walls(
      foot.map(([x, z]): P2 => [x * 1.02, z * 1.02]),
      { from: -2, to: 18 },
    );
  },
};
const facing = (q: readonly V3[], out: V3): boolean => {
  const [a, b, c] = [q[0]!, q[1]!, q[2]!];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  return (
    (u[1] * v[2] - u[2] * v[1]) * out[0] +
      (u[2] * v[0] - u[0] * v[2]) * out[1] +
      (u[0] * v[1] - u[1] * v[0]) * out[2] >
    0
  );
};

/** 30 St Mary Axe: dark spirals climb around it, five degrees a storey. */
export const GHERKIN: Model = {
  id: "gherkin",
  marks: [10],
  at: [2194.1, 14.7, -774.6],
  bearing: 0,
  far: 1500,
  build(kit) {
    const radius: readonly P2[] = [
      [0, 24.7],
      [8, 25.4],
      [20, 26.3],
      [37, 27.4],
      [53, 28],
      [70, 28.2],
      [88, 27.6],
      [105, 26],
      [122, 23.4],
      [138, 19.8],
      [152, 15.4],
      [163, 10.8],
      [171, 6.4],
      [177, 2.8],
      [180, 0.1],
    ];
    const r = (y: number): number => {
      const i = Math.max(
        1,
        radius.findIndex(([h]) => h >= y),
      );
      const [[h0, r0], [h1, r1]] = [radius[i - 1]!, radius[i]!];
      return r0 + ((r1 - r0) * (y - h0)) / (h1 - h0);
    };
    const s = spot(kit);
    const draw = (
      shape: (
        stuff: "curtain" | "glass" | "clearGlass" | "curtainBlue",
      ) => ReturnType<typeof s.near>,
      around: number,
      rows: number,
    ): void => {
      for (let j = 0; j < rows; j++) {
        const [y0, y1] = [(180 * j) / rows, (180 * (j + 1)) / rows];
        for (let i = 0; i < around; i++) {
          // Two families of diagonals: each cell is a pair of triangles.
          const p = (k: number, y: number, half: number): V3 => {
            const a = ((k + half) / around) * TAU;
            return [Math.cos(a) * r(y), y, Math.sin(a) * r(y)];
          };
          const h = (j % 2) / 2;
          const spiral = (((i + Math.floor(j / 2)) % 6) + 6) % 6 < 2;
          const stuff = y0 > 164 ? "clearGlass" : spiral ? "glass" : "curtainBlue";
          const [u, v] = [3 / 8, 180 / rows / 16.4];
          const out: V3 = [
            Math.cos(((i + 0.5) / around) * TAU),
            0.1,
            Math.sin(((i + 0.5) / around) * TAU),
          ];
          const tri = (q: V3[], uv: P2[]): void => {
            const n = facing(q, out);
            shape(stuff).face(n ? q : q.toReversed(), n ? uv : uv.toReversed());
          };
          tri(
            [p(i, y0, h), p(i + 1, y0, h), p(i, y1, h + 0.5)],
            [
              [i * u, -j * v],
              [(i + 1) * u, -j * v],
              [(i + 0.5) * u, -(j + 1) * v],
            ],
          );
          tri(
            [p(i, y1, h + 0.5), p(i + 1, y1, h + 0.5), p(i + 1, y0, h)],
            [
              [(i + 0.5) * u, -(j + 1) * v],
              [(i + 1.5) * u, -(j + 1) * v],
              [(i + 1) * u, -j * v],
            ],
          );
        }
      }
    };
    draw((stuff) => s.near(stuff), 36, 44);
    draw((stuff) => s.far(stuff), 12, 10);
    // White diamonds of steel over the glass, two storeys a step.
    for (let i = 0; i < 18; i++)
      for (const way of [-1, 1]) {
        const path = Array.from({ length: 20 }, (_, k): V3 => {
          const y = (k / 19) * 168;
          const a = ((i + (way * k) / 4) / 18) * TAU;
          return [Math.cos(a) * (r(y) + 0.12), y, Math.sin(a) * (r(y) + 0.12)];
        });
        s.near("lineGrey").line(path, 0.16);
      }
    s.near("lampWarm").lathe(
      [0, 0, 0],
      [
        [164, 7],
        [164.6, 7],
        [164.7, 0],
      ],
      20,
    );
    s.near("lineLampRed").lamp([0, 180.5, 0], 0.3);
  },
};

/** Half its width and depth at a height. */
const half = (y: number): P2 => {
  const t = Math.min(1, y / 134);
  return [19.4 + 6 * t ** 1.3, 21.8 + 10.5 * t ** 1.7];
};

const ring = (y: number, grow = 0): P2[] => {
  const [a, b] = half(y);
  const [x, z] = [a + grow, b + grow];
  return [
    [-x + 4, -z],
    [x - 4, -z],
    [x, -z + 5],
    [x, z - 5],
    [x - 4, z],
    [-x + 4, z],
    [-x, z - 5],
    [-x, -z + 5],
  ];
};

const roof = (t: number, x: number): V3 => {
  const [w, z] = half(136);
  return [x * w, 136 + Math.sin(Math.PI * (0.12 + t * 0.8)) * 24 - 5, -z + t * 2 * z];
};

/** 20 Fenchurch Street: wider at the top than at the foot, a garden under its bent roof. */
export const FENCHURCH: Model = {
  id: "sky-garden",
  marks: [11],
  at: [1972, 16, -418],
  bearing: 9.7,
  far: 1500,
  build(kit) {
    const s = spot(kit);
    const steps = [0, 20, 40, 60, 80, 100, 120, 136];
    for (let i = 1; i < steps.length; i++) {
      const [a, b] = [steps[i - 1]!, steps[i]!];
      s.near("curtain").walls(ring(a), { from: a, to: b, into: ring(b), top: false });
    }
    s.far("curtain").walls(ring(0), { from: 0, to: 136, into: ring(136) });
    // Fins on the long sides, from the foot over the roof.
    for (const side of [-1, 1])
      for (let i = -8; i <= 8; i++) {
        const path = steps.map((y): V3 => {
          const [x, z] = half(y);
          return [side * (x + 0.2), y, (i / 8) * (z - 5.5)];
        });
        s.near("lineWhite").line(path, 0.16);
      }
    // The roof bends from the north side over to the south.
    for (let k = 0; k < 12; k++) {
      const [t0, t1] = [k / 12, (k + 1) / 12];
      s.both(k > 2 && k < 11 ? "clearGlass" : "steelWhite").facing(
        [roof(t0, -1), roof(t0, 1), roof(t1, 1), roof(t1, -1)],
        [0, 1, 0],
      );
      for (const x of [-1, 1])
        s.both("clearGlass").facing(
          [
            roof(t0, x),
            roof(t1, x),
            [roof(t1, x)[0], 136, roof(t1, x)[2]],
            [roof(t0, x)[0], 136, roof(t0, x)[2]],
          ],
          [x, 0, 0],
        );
    }
    for (const x of [-1, -0.6, -0.2, 0.2, 0.6, 1])
      s.near("lineWhite").line(
        Array.from({ length: 13 }, (_, k) => roof(k / 12, x)),
        0.2,
      );
    s.near("lawn").box([0, 137, 6], [40, 2, 36]);
    for (let i = 0; i < 24; i++)
      s.near("lineLampWarm").lamp(
        [(((i * 7) % 24) / 24 - 0.5) * 42, 141, ((i % 5) / 5 - 0.4) * 44],
        0.35,
        8,
      );
    s.near("lampWarm").box([0, 139, -20], [36, 0.5, 1]);
  },
};

/** The Leadenhall Building: a wedge that leans away from St Paul's, its frame outside, its lifts behind. */
export const LEADENHALL: Model = {
  id: "leadenhall",
  marks: [12],
  at: [2058.2, 14.2, -707.4],
  bearing: 180,
  far: 1500,
  build(kit) {
    const s = spot(kit);
    // Looking south, -z: this side leans back.
    const [w, back, high] = [24.2, 10, 224];
    const front = (y: number): number => -28.5 + (y / high) * 35;
    const step = 28;
    for (let y = 0; y < high; y += step) {
      const [a, b] = [y, Math.min(high, y + step)];
      s.near("curtainBlue").walls(
        [
          [-w, front(a)],
          [w, front(a)],
          [w, back],
          [-w, back],
        ],
        {
          from: a,
          to: b,
          into: [
            [-w, front(b)],
            [w, front(b)],
            [w, back],
            [-w, back],
          ],
          top: b === high,
        },
      );
    }
    s.far("curtainBlue").walls(
      [
        [-w, front(0)],
        [w, front(0)],
        [w, back],
        [-w, back],
      ],
      {
        from: 0,
        to: high,
        into: [
          [-w, front(high)],
          [w, front(high)],
          [w, back],
          [-w, back],
        ],
      },
    );
    // The frame: seven storeys a step, crossed.
    const p = (x: number, y: number): V3 => [x * w, y, front(y) - 0.5];
    for (let k = 0; k < 8; k++) {
      const [a, b] = [k * step, (k + 1) * step];
      s.near("lineFloodSteel").line([p(-1, a), p(1, a)], 0.28);
      for (const x of [-1, -1 / 3, 1 / 3]) {
        s.near("lineFloodSteel").line([p(x, a), p(x + (k % 2 ? 2 / 3 : 0), b)], 0.28);
        s.near("lineFloodSteel").line([p(x + 2 / 3, a), p(x + (k % 2 ? 0 : 2 / 3), b)], 0.28);
      }
      for (const side of [-1, 1]) {
        const q = (z: number, y: number): V3 => [side * (w + 0.4), y, z];
        s.near("lineFloodSteel").line([q(front(a), a), q(back, a)], 0.22);
        s.near("lineFloodSteel").line([q(front(a), a), q(back, b)], 0.22);
      }
    }
    // Lifts and stairs to the north, bright yellow inside.
    s.both("steelGrey").box([0, 98, 17], [43, 196, 12]);
    s.both("steelGrey").box([-14, 65, 28], [16, 130, 8]);
    for (let i = 0; i < 6; i++) {
      s.near("lineLampWarm").line(
        [
          [-18 + i * 7.2, 4, 23.2],
          [-18 + i * 7.2, 194, 23.2],
        ],
        0.14,
      );
      s.near("steelTan").box([-18 + i * 7.2, 60 + ((i * 53) % 120), 24], [2.6, 5, 1.6]);
    }
    s.near("steelGrey").box([0, 226, 8], [40, 5, 3]);
  },
};
