/** Washing: ropes between poles, sheets over them that one stands on, shirts and socks behind, and the painters' cradles. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Ledge, Mover } from "../../core/level";
import { sheet, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import type { Stock } from "./stock";

/** Two ropes beside each other, this far from the middle. */
const APART = 0.46;

interface Cloth {
  slot: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** How far it swings, and when. */
  swing: number;
  phase: number;
}
export interface Washing {
  update(time: number): void;
}

const linen = (kit: Kit, colour: number): MaterialId =>
  kit.stuff.of("cloth", colour, { translucency: 0.55 });

/** Hangs from its upper edge at 0; folds get deeper downwards. */
function hanging(
  m: ReturnType<Model["round"]>,
  x0: number,
  w: number,
  h: number,
  seed: number,
  from = 0,
  to = 1,
): void {
  sheet(
    m,
    Math.ceil(w * 5),
    7,
    (u, v) => {
      const t = from + (to - from) * v;
      const x = x0 + u * w;
      const fold = Math.sin(x * 2.1 + seed) * 0.12 + Math.sin(x * 4.7 + seed * 2.3 + t) * 0.07;
      return [
        x + (0.5 - u) * 0.12 * t,
        -h * t - 0.05 * Math.sin(u * Math.PI) * t,
        fold * (0.12 + t * 1.1) + 0.12 * t * t,
      ];
    },
    true,
  );
}

function peg(m: ReturnType<Model["flat"]>, x: number, y: number, z: number, lean = 0): void {
  for (const k of [-1, 1]) m.box([x + lean, y - 0.02, z + k * 0.06], [0.075, 0.27, 0.04], 0.02);
}

/** `ends`: from where to where the ropes of each pair of ledges go. */
export function washing(
  kit: Kit,
  still: Model,
  s: Stock,
  lines: readonly Ledge[],
  base: number,
): Washing {
  const cloths: Cloth[] = [];
  const hang = (model: Model, x: number, y: number, z: number, swing: number, yaw = 0): void => {
    cloths.push({ slot: kit.mover(model), x, y, z, yaw, swing, phase: x * 0.7 + z });
  };
  const colours = [0xfbf4e6, 0xf6ead0, 0xf4f1ea, 0xf3e6d6];
  const trims = [0x9db4cc, 0xd09a8c, 0xe3c27c, 0x9cb8a4];
  const rope = still.round(s.rope);
  const pegs = still.flat(s.boards);

  lines.forEach((l, i) => {
    // Two cloths side by side, so that the line reads as something laid on it.
    const cut = l.w * (i % 2 ? 0.46 : 0.55);
    for (const [k, x, w] of [
      [0, l.x, cut - 0.03],
      [1, l.x + cut + 0.03, l.w - cut - 0.03],
    ] as const) {
      const white = linen(kit, colours[(i * 2 + k) % 4]!);
      const trim = linen(kit, trims[(i * 2 + k) % 4]!);
      // Over the ropes: flat between them, round at both edges. It sags less than one sees.
      const top: V3[][] = [];
      for (let a = 0; a <= 18; a++) {
        const t = a / 18;
        const row: V3[] = [];
        const n = Math.ceil(w * 2);
        for (let b = 0; b <= n; b++) {
          const px = x + (w * b) / n;
          const edge = Math.abs(t - 0.5) * 2;
          const z = (t - 0.5) * 2 * (APART + 0.09);
          const wrinkle = 0.014 * Math.sin(px * 3.1 + t * 5) + 0.012 * Math.sin(px * 7 + t * 9);
          row.push([
            px,
            l.y -
              0.02 -
              0.03 * (1 - edge ** 6) +
              wrinkle -
              (edge > 0.8 ? ((edge - 0.8) / 0.2) ** 2 * 0.1 : 0),
            z,
          ]);
        }
        top.push(row);
      }
      still.round(white).grid(top.toReversed());
      const long = 2.5 + ((i * 7 + k * 3) % 4) * 0.35;
      for (const side of [1, -1]) {
        const flap = new Model();
        const h = side > 0 ? long : long * 0.75;
        hanging(flap.round(white), 0, w, h, i * 3 + k, 0, 0.8);
        hanging(flap.round(trim), 0, w, h, i * 3 + k, 0.8, 0.88);
        hanging(flap.round(white), 0, w, h, i * 3 + k, 0.88, 1);
        // Turned round for the far side.
        if (side > 0) hang(flap, x, l.y - 0.1, APART + 0.09, 0.09);
        else hang(flap, x + w, l.y - 0.1, -APART - 0.09, 0.09, Math.PI);
      }
      for (const t of [0.06, 0.94]) peg(pegs, x + w * t, l.y - 0.02, APART + 0.1);
    }
  });

  // Ledges come in pairs on one pair of ropes; a pole before, between and after them.
  for (let i = 0; i < lines.length; i += 2) {
    const [a, b] = [lines[i]!, lines[i + 1]!];
    const poles = [
      [a.x - 0.75, a.y],
      [(a.x + a.w + b.x) / 2, (a.y + b.y) / 2],
      [b.x + b.w + 0.75, b.y],
    ] as const;
    for (const [x, y] of poles) {
      const wood = still.round(s.beam);
      wood.pipe(
        [
          [x, base, -1.15],
          [x + 0.03, y - 3, -1.12],
          [x, y + 0.5, -1.15],
        ],
        0.14,
        10,
      );
      still.flat(s.beam).box([x, y - 0.06, -0.3], [0.09, 0.11, 1.05], 0.03);
      wood.pipe(
        [
          [x, y - 1.1, -1.1],
          [x, y - 0.14, -0.2],
        ],
        0.06,
        7,
      );
      still.flat(s.zinc).box([x, y + 0.53, -1.15], [0.2, 0.03, 0.2], 0.02);
      for (const z of [-APART, APART])
        still.flat(s.iron).box([x, y + 0.02, z], [0.12, 0.09, 0.05], 0.03);
    }
    for (const z of [-APART, APART]) {
      const way: V3[] = [];
      poles.forEach(([x, y], k) => {
        way.push([x, y - 0.045, z]);
        const l = k === 0 ? a : k === 1 ? b : undefined;
        if (l) way.push([l.x, l.y - 0.05, z], [l.x + l.w, l.y - 0.05, z]);
      });
      rope.pipe(way, 0.045, 7);
      // Tied down to the pole's foot.
      const [first, last] = [poles[0], poles[2]];
      rope.pipe(
        [
          [first[0], first[1] - 0.05, z],
          [first[0], first[1] - 1.6, -1.05],
        ],
        0.035,
        6,
      );
      rope.pipe(
        [
          [last[0], last[1] - 0.05, z],
          [last[0], last[1] - 1.6, -1.05],
        ],
        0.035,
        6,
      );
    }
    small(kit, still, s, hang, poles[0][0] - 2, poles[2][0] + 2, Math.min(a.y, b.y) + 0.9, base, i);
  }
  return {
    update(time) {
      for (const c of cloths) {
        // Gusts go along the line.
        const gust = 0.55 + 0.45 * Math.sin(time * 0.7 - c.x * 0.09);
        const wave =
          Math.sin(time * 1.9 + c.phase) * 0.6 + Math.sin(time * 3.3 + c.phase * 1.7) * 0.4;
        const away = c.yaw === 0 ? -1 : 1;
        kit.put(
          c.slot,
          c.x,
          c.y,
          c.z,
          c.yaw,
          away * (0.02 + c.swing * gust * (0.5 + 0.5 * wave)),
          c.swing * 0.25 * wave * gust,
        );
      }
    },
  };
}

/** A thinner line further back with shirts, trousers and socks on it. */
function small(
  kit: Kit,
  still: Model,
  s: Stock,
  hang: (model: Model, x: number, y: number, z: number, swing: number) => void,
  x0: number,
  x1: number,
  y: number,
  base: number,
  seed: number,
): void {
  const luck = random(seed + 40);
  const z = -4.2;
  const sag = (x: number): number => y - 0.7 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI);
  still.round(s.rope).pipe(
    Array.from({ length: 13 }, (_, i): V3 => {
      const x = x0 + ((x1 - x0) * i) / 12;
      return [x, sag(x), z];
    }),
    0.04,
    6,
  );
  for (const x of [x0, x1]) {
    still.round(s.beam).pipe(
      [
        [x, base, z],
        [x, y + 0.6, z],
      ],
      0.13,
      9,
    );
    still.flat(s.beam).box([x, y + 0.15, z], [0.55, 0.08, 0.08], 0.02);
  }
  const dyes = [0xb0553c, 0x47638a, 0xd9a441, 0x6d8a62, 0xe6dcc6, 0x8a4a5c].map((c) =>
    linen(kit, c),
  );
  let x = x0 + 1;
  let n = seed;
  while (x < x1 - 2.6) {
    const dye = dyes[n % dyes.length]!;
    const m = new Model();
    const kind = n % 3;
    let wide: number;
    if (kind === 0) {
      // A shirt, by its hem: sleeves fall past its shoulders.
      wide = 2.1;
      hanging(m.round(dye), 0, wide, 2.7, n);
      for (const k of [0, 1])
        sheet(
          m.round(dye),
          4,
          6,
          (u, v) => {
            const cx = (k ? wide - 0.05 : 0.05) + (k ? 1 : -1) * (0.14 + 0.12 * Math.sin(v * 2.4));
            return [
              cx + (u - 0.5) * (0.62 - 0.2 * v),
              -2.05 - v * 1.75 + 0.35 * (u - 0.5) * (k ? 1 : -1),
              0.1 + 0.12 * Math.sin(u * 5 + v * 3),
            ];
          },
          true,
        );
    } else if (kind === 1) {
      // A pair of socks with toes and heels of another colour.
      wide = 1.5;
      for (const k of [0, 1]) {
        const at = 0.35 + k * 0.8;
        const toe = dyes[(n + 2) % dyes.length]!;
        const leg = (mat: MaterialId, from: number, to: number): void => {
          const path: V3[] = [];
          for (let i = from; i <= to; i++) {
            const t = i / 12;
            const turn = Math.max(0, t - 0.62) / 0.38;
            path.push([
              at + 0.62 * turn ** 1.3,
              -1.75 * Math.min(1, t / 0.72) - 0.05 * turn,
              0.05 * Math.sin(t * 6 + k),
            ]);
          }
          m.round(mat).pipe(path, 0.2, 9);
        };
        leg(toe, 0, 1);
        leg(dye, 1, 10);
        leg(toe, 10, 12);
      }
    } else {
      // A towel with stripes.
      wide = 1.7;
      const stripe = dyes[(n + 3) % dyes.length]!;
      let from = 0;
      for (const [to, mat] of [
        [0.62, dye],
        [0.68, stripe],
        [0.74, dye],
        [0.8, stripe],
        [1, dye],
      ] as const) {
        hanging(m.round(mat), 0, wide, 2.6, n, from, to);
        from = to;
      }
    }
    hang(m, x, sag(x + wide / 2) - 0.02, z, 0.15);
    for (const t of kind === 1 ? [0.23, 0.77] : [0.08, 0.92])
      peg(still.flat(s.boards), x + wide * t, sag(x + wide / 2), z);
    x += wide + 0.5 + luck() * 1.3;
    n++;
  }
}

/** A painters' cradle: two boards in irons, on ropes that go up and out of sight. */
export function cradle(kit: Kit, s: Stock, { w }: Mover): Model {
  const m = new Model();
  const boards = m.flat(s.boards);
  for (const [z, d] of [
    [-0.78, 0.36],
    [0, 0.38],
    [0.78, 0.36],
  ] as const)
    boards.box([w / 2, -0.1, z], [w / 2, 0.1, d], 0.035);
  const iron = m.round(s.iron);
  const rope = m.round(s.rope);
  const HIGH = 21;
  for (const x of [0.32, w - 0.32]) {
    iron.pipe(
      [
        [x, 0.1, -1.22],
        [x, -0.26, -1.18],
        [x, -0.26, 1.18],
        [x, 0.1, 1.22],
      ],
      0.05,
      8,
    );
    // Four falls of rope meet at a block over each end.
    for (const z of [-1.22, 1.22])
      rope.pipe(
        [
          [x, 0.08, z],
          [x, 4.6, z * 0.12],
        ],
        0.035,
        6,
      );
    turned(
      m.round(s.beam),
      [x, 4.5, 0],
      [
        [0, 0.02],
        [0.02, 0.16],
        [0.4, 0.2],
        [0.72, 0.12],
        [0.75, 0.02],
      ],
      12,
    );
    rope.pipe(
      [
        [x, 5.2, -0.06],
        [x, HIGH, -0.06],
      ],
      0.035,
      6,
    );
    rope.pipe(
      [
        [x, 5.2, 0.07],
        [x, HIGH, 0.07],
      ],
      0.035,
      6,
    );
  }
  // A pail on a hook behind, clear of the kettle, and what has dripped.
  const paint = kit.stuff.of("enamel", 0xf1e4c4);
  const px = w - 0.75;
  turned(
    m.round(s.zinc),
    [px, -1.35, -1.42],
    [
      [0, 0.02],
      [0, 0.27],
      [0.62, 0.34],
      [0.66, 0.37],
      [0.62, 0.32],
      [0.45, 0.31],
    ],
    18,
  );
  m.flat(paint).box([px, -0.86, -1.42], [0.21, 0.01, 0.21]);
  iron.pipe(
    [
      [px - 0.34, -0.72, -1.42],
      [px - 0.2, -0.42, -1.41],
      [px, -0.3, -1.3],
      [px + 0.2, -0.42, -1.41],
      [px + 0.34, -0.72, -1.42],
    ],
    0.022,
    6,
  );
  for (const [x, l] of [
    [0.7, 0.3],
    [0.95, 0.16],
    [1.7, 0.22],
    [2.2, 0.4],
  ] as const)
    m.round(paint).pipe(
      [
        [x, -0.02, 1.13],
        [x, -0.05, 1.155],
        [x, -0.05 - l, 1.155],
      ],
      0.05,
      7,
    );
  return m;
}
