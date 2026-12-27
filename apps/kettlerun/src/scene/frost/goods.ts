/** What is sold at the market: candles, gingerbread, glass balls, wooden toys. Each stands with its foot at `at`. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import type { Model } from "../../look/kit";
import type { dice } from "../../look/noise";
import { limb, spike } from "../foes/shape";
import { type P2, type Palette, slab, TAU } from "./plan";

type Dice = ReturnType<typeof dice>;

export function candle(
  m: Model,
  p: Palette,
  [x, y, z]: V3,
  r: number,
  h: number,
  red: boolean,
  lit = true,
): void {
  m.round(red ? p.waxRed : p.wax).lathe(
    [
      [0, r],
      [h - 0.03, r],
      [h, r * 0.86],
      [h - 0.05, r * 0.5],
      [h - 0.06, 0],
    ],
    9,
    [x, y, z],
    "y",
  );
  // A run of wax down its side.
  limb(
    m.round(red ? p.waxRed : p.wax),
    [
      [x + r * 0.7, y + h - 0.01, z + r * 0.7],
      [x + r * 0.76, y + h * 0.7, z + r * 0.76],
      [x + r * 0.72, y + h * 0.5, z + r * 0.72],
    ],
    [r * 0.2, r * 0.17, r * 0.24],
    5,
  );
  if (!lit) return;
  m.round(p.flame).lathe(
    [
      [h - 0.02, 0.01],
      [h + 0.06, 0.05],
      [h + 0.13, 0.055],
      [h + 0.24, 0.028],
      [h + 0.34, 0],
    ],
    6,
    [x, y, z],
    "y",
  );
}

const HEART: P2[] = Array.from({ length: 30 }, (_, i): P2 => {
  const t = (i / 30) * TAU;
  return [
    0.062 * 16 * Math.sin(t) ** 3 * 0.9,
    0.062 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) + 0.1,
  ];
});
/** A heart of gingerbread that hangs from `at`: icing around it, a flower in it, a ribbon. */
export function heart(m: Model, p: Palette, [x, y, z]: V3, r: number, ribbon: MaterialId): void {
  const c: V3 = [x, y - r * 1.75, z];
  // In fans from the middle: a heart is not convex.
  const n = HEART.length;
  for (let i = 0; i < n; i++) {
    const [a, b] = [HEART[i]!, HEART[(i + 1) % n]!];
    const q = (k: P2, s: number, d: number): V3 => [
      c[0] + k[0] * r * s,
      c[1] + k[1] * r * s,
      c[2] + d,
    ];
    const g = m.flat(p.ginger);
    g.face([[c[0], c[1], c[2] + 0.1 * r], q(a, 0.95, 0.1 * r), q(b, 0.95, 0.1 * r)], [0, 0, 1]);
    g.face([q(a, 0.95, 0.1 * r), q(b, 0.95, 0.1 * r), q(b, 1, 0), q(a, 1, 0)], [a[0], a[1], 0.6]);
    g.face([[c[0], c[1], c[2] - 0.08], q(a, 1, 0), q(b, 1, 0)], [0, 0, -1]);
  }
  limb(
    m.round(p.icing),
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const k = HEART[i % n]!;
      const s = 0.8 + 0.045 * Math.sin(i * 2.1);
      return [c[0] + k[0] * r * s, c[1] + k[1] * r * s, c[2] + 0.12 * r];
    }),
    () => 0.045 * r,
    5,
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    ball(
      m.round(p.icing),
      [c[0] + Math.sin(a) * 0.2 * r, c[1] + 0.12 * r + Math.cos(a) * 0.2 * r, c[2] + 0.11 * r],
      [0.11 * r, 0.11 * r, 0.05],
      7,
    );
  }
  ball(m.round(p.enamelRed), [c[0], c[1] + 0.12 * r, c[2] + 0.13 * r], [0.1 * r, 0.1 * r, 0.05], 8);
  for (const s of [-1, 1])
    limb(
      m.round(ribbon),
      [
        [c[0] + s * 0.4 * r, c[1] + 0.85 * r, c[2] + 0.02],
        [c[0] + s * 0.25 * r, c[1] + 1.35 * r, c[2]],
        [x, y, z],
      ],
      () => 0.035 * r,
      4,
    );
}

/** A ball of glass on a thread. */
export function bauble(
  m: Model,
  p: Palette,
  [x, y, z]: V3,
  r: number,
  kind: number,
  thread = 0.4,
): void {
  ball(m.round(p.balls[kind % 5]!), [x, y - thread - r, z], [r, r, r], 12);
  m.round(p.brass).lathe(
    [
      [-0.05 * r, r * 0.26],
      [0.16 * r, r * 0.24],
      [0.18 * r, 0],
    ],
    8,
    [x, y - thread, z],
    "y",
  );
  slab(m, p.wire, [x - 0.008, x + 0.008], [y - thread, y], [z - 0.008, z + 0.008]);
}

/** A nutcracker, turned and painted, `h` tall. */
export function cracker(m: Model, p: Palette, [x, y, z]: V3, h: number, coat: MaterialId): void {
  const at: V3 = [x, y, z];
  const l = (mat: MaterialId, profile: P2[], n = 10): void =>
    m.round(mat).lathe(
      profile.map(([a, r]) => [a * h, r * h] as const),
      n,
      at,
      "y",
    );
  l(p.enamelGreen, [
    [0, 0.17],
    [0.05, 0.17],
    [0.06, 0],
  ]);
  for (const s of [-1, 1]) {
    m.round(p.black).lathe(
      [
        [0.05 * h, 0.06 * h],
        [0.2 * h, 0.055 * h],
        [0.21 * h, 0],
      ],
      10,
      [x + s * 0.065 * h, y, z],
      "y",
    );
    m.round(p.enamelCream).lathe(
      [
        [0.2 * h, 0.052 * h],
        [0.36 * h, 0.06 * h],
      ],
      10,
      [x + s * 0.065 * h, y, z],
      "y",
    );
    limb(
      m.round(coat),
      [
        [x + s * 0.13 * h, y + 0.62 * h, z],
        [x + s * 0.19 * h, y + 0.5 * h, z],
        [x + s * 0.16 * h, y + 0.38 * h, z + 0.05 * h],
      ],
      [0.045 * h, 0.04 * h, 0.035 * h],
      8,
    );
    ball(
      m.round(p.enamelCream),
      [x + s * 0.16 * h, y + 0.36 * h, z + 0.055 * h],
      [0.035 * h, 0.035 * h, 0.035 * h],
      8,
    );
    ball(
      m.round(p.brass),
      [x + s * 0.13 * h, y + 0.645 * h, z],
      [0.05 * h, 0.022 * h, 0.05 * h],
      8,
    );
    ball(
      m.round(p.black),
      [x + s * 0.035 * h, y + 0.78 * h, z + 0.082 * h],
      [0.013 * h, 0.018 * h, 0.01 * h],
      6,
    );
  }
  l(coat, [
    [0.34, 0.13],
    [0.36, 0.14],
    [0.5, 0.115],
    [0.62, 0.135],
    [0.65, 0.1],
    [0.66, 0],
  ]);
  l(p.brass, [
    [0.46, 0.121],
    [0.465, 0.128],
    [0.495, 0.126],
    [0.5, 0.118],
  ]);
  l(p.enamelCream, [
    [0.65, 0.07],
    [0.68, 0.09],
    [0.8, 0.092],
    [0.83, 0.08],
  ]);
  // Beard, mouth, hat.
  slab(
    m,
    p.icing,
    [x - 0.05 * h, x + 0.05 * h],
    [y + 0.6 * h, y + 0.72 * h],
    [z + 0.07 * h, z + 0.105 * h],
    0.01,
  );
  slab(
    m,
    p.enamelRed,
    [x - 0.03 * h, x + 0.03 * h],
    [y + 0.72 * h, y + 0.74 * h],
    [z + 0.08 * h, z + 0.1 * h],
  );
  l(p.brass, [
    [0.82, 0.1],
    [0.845, 0.105],
    [0.85, 0.09],
  ]);
  l(p.black, [
    [0.845, 0.092],
    [0.98, 0.105],
    [1, 0.08],
    [1, 0],
  ]);
  ball(m.round(p.enamelRed), [x, y + 0.93 * h, z + 0.1 * h], [0.024 * h, 0.03 * h, 0.015 * h], 8);
}

/** A little horse on rockers. */
export function horse(m: Model, p: Palette, [x, y, z]: V3, s: number, coat: MaterialId): void {
  for (const d of [-0.16, 0.16]) {
    limb(
      m.round(p.enamelRed),
      Array.from({ length: 9 }, (_, i): V3 => {
        const t = i / 4 - 1;
        return [x + t * 0.75 * s, y + (0.05 + 0.2 * t * t) * s, z + d * s];
      }),
      () => 0.045 * s,
      5,
    );
    for (const q of [-0.32, 0.32])
      limb(
        m.round(coat),
        [
          [x + q * 1.15 * s, y + 0.1 * s, z + d * s],
          [x + q * s, y + 0.55 * s, z + d * 0.7 * s],
        ],
        [0.05 * s, 0.085 * s],
        6,
      );
  }
  ball(m.round(coat), [x, y + 0.64 * s, z], [0.46 * s, 0.2 * s, 0.19 * s], 10);
  limb(
    m.round(coat),
    [
      [x + 0.32 * s, y + 0.66 * s, z],
      [x + 0.46 * s, y + 0.95 * s, z],
      [x + 0.5 * s, y + 1.1 * s, z],
    ],
    [0.17 * s, 0.12 * s, 0.1 * s],
    8,
  );
  ball(m.round(coat), [x + 0.6 * s, y + 1.08 * s, z], [0.2 * s, 0.1 * s, 0.09 * s], 8);
  for (let i = 0; i < 5; i++)
    ball(
      m.round(p.black),
      [x + (0.32 + i * 0.035) * s, y + (0.82 + i * 0.085) * s, z],
      [0.06 * s, 0.07 * s, 0.05 * s],
      7,
    );
  slab(
    m,
    p.enamelRed,
    [x - 0.16 * s, x + 0.14 * s],
    [y + 0.76 * s, y + 0.88 * s],
    [z - 0.2 * s, z + 0.2 * s],
    0.03 * s,
  );
  limb(
    m.round(p.black),
    [
      [x - 0.44 * s, y + 0.7 * s, z],
      [x - 0.6 * s, y + 0.55 * s, z],
      [x - 0.62 * s, y + 0.3 * s, z],
    ],
    [0.05 * s, 0.07 * s, 0.01],
    6,
  );
}

/** A mug, painted, steaming in the mind. */
export function mug(
  m: Model,
  [x, y, z]: V3,
  s: number,
  coat: MaterialId,
  inside: MaterialId,
): void {
  m.round(coat).lathe(
    [
      [0, 0.2 * s],
      [0.03 * s, 0.23 * s],
      [0.5 * s, 0.24 * s],
      [0.52 * s, 0.215 * s],
      [0.42 * s, 0.2 * s],
    ],
    14,
    [x, y, z],
    "y",
  );
  m.round(inside).lathe(
    [
      [0.43 * s, 0.205 * s],
      [0.44 * s, 0],
    ],
    12,
    [x, y, z],
    "y",
  );
  limb(
    m.round(coat),
    [
      [x + 0.22 * s, y + 0.42 * s, z],
      [x + 0.38 * s, y + 0.36 * s, z],
      [x + 0.37 * s, y + 0.18 * s, z],
      [x + 0.22 * s, y + 0.12 * s, z],
    ],
    () => 0.035 * s,
    6,
  );
}

/** A tower of rings. */
export function rings(m: Model, p: Palette, at: V3, s: number): void {
  const mats = [p.enamelRed, p.enamelGold, p.enamelGreen, p.enamelBlue, p.enamelRed];
  mats.forEach((mat, i) => {
    const r = (0.3 - 0.045 * i) * s;
    m.round(mat).lathe(
      [
        [i * 0.13 * s, r * 0.8],
        [(i * 0.13 + 0.03) * s, r],
        [(i * 0.13 + 0.1) * s, r],
        [(i * 0.13 + 0.13) * s, r * 0.8],
        [(i * 0.13 + 0.13) * s, 0],
      ],
      11,
      at,
      "y",
    );
  });
  ball(m.round(p.enamelGold), [at[0], at[1] + 0.72 * s, at[2]], [0.09 * s, 0.09 * s, 0.09 * s], 10);
}

/** A round loaf cake of gingerbread, or a heap of them. */
export function cookies(m: Model, p: Palette, [x, y, z]: V3, s: number): void {
  m.round(p.tin).lathe(
    [
      [0, 0.3 * s],
      [0.02, 0.46 * s],
      [0.07 * s, 0.5 * s],
      [0.03, 0.42 * s],
      [0.03, 0],
    ],
    18,
    [x, y, z],
    "y",
  );
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    const q = (i < 6 ? 0.27 : 0.12) * s;
    const h = y + (i < 6 ? 0.06 : 0.16) * s;
    const at: V3 = [x + Math.sin(a) * q, h, z + Math.cos(a) * q];
    m.round(p.ginger).lathe(
      [
        [-0.05 * s, 0.13 * s],
        [0, 0.16 * s],
        [0.05 * s, 0.13 * s],
      ],
      9,
      at,
      "y",
    );
    m.round(i % 3 ? p.icing : p.waxRed).lathe(
      [
        [0.045 * s, 0.13 * s],
        [0.075 * s, 0.09 * s],
        [0.08 * s, 0],
      ],
      8,
      at,
      "y",
    );
  }
}

/** Fir green wound along a line, with balls in it. */
export function garland(
  m: Model,
  p: Palette,
  path: readonly V3[],
  thick: number,
  seed: Dice,
  balls = true,
): void {
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i]!, path[i + 1]!];
    for (let k = 0; k < 16; k++) {
      const t = (k + seed()) / 16;
      const at: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const c = seed(0, TAU);
      const q = thick * seed(0.7, 1.25);
      spike(
        m.flat(p.fir[k % 3]!),
        at,
        [
          at[0] + Math.cos(c) * q * 0.8 + seed(-0.1, 0.1),
          at[1] + Math.sin(c) * q,
          at[2] + Math.abs(Math.sin(c * 2.3)) * q,
        ],
        thick * 0.3,
        3,
      );
    }
    if (balls && i % 2)
      ball(
        m.round(p.balls[(i >> 1) % 2]!),
        [b[0], b[1] - thick * 0.3, b[2] + thick * 0.7],
        [thick * 0.36, thick * 0.36, thick * 0.36],
        9,
      );
  }
}

/** Cloth in stripes along x, from `z0`,`y0` behind down to `z1`,`y1` in front, then a border with round tongues. */
export function awning(
  m: Model,
  mats: readonly [MaterialId, MaterialId],
  [x0, x1]: P2,
  [y0, z0]: P2,
  [y1, z1]: P2,
  hang: number,
  stripe = 0.7,
): void {
  const n = Math.max(3, Math.round((x1 - x0) / stripe));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + i * w, x0 + (i + 1) * w];
    const f = m.round(mats[i % 2]!);
    const row = (t: number, d: number): V3[] =>
      [0, 0.5, 1].map((u): V3 => [
        a + (b - a) * u,
        y0 + (y1 - y0) * t - 0.05 * Math.sin(t * Math.PI) - d,
        z0 + (z1 - z0) * t,
      ]);
    f.grid([row(1, 0), row(0.5, 0), row(0, 0)]);
    f.grid([row(0, 0.03), row(0.5, 0.03), row(1, 0.03)]);
    const tongue = (d: number): V3[][] =>
      [0, 0.55, 0.8, 1].map((t) =>
        [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u): V3 => {
          const round = 0.62 + 0.38 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
          return [
            a + 0.01 + (b - a - 0.02) * u,
            y1 - hang * t * round,
            z1 + d + 0.05 * Math.sin(t * 2 + i) * t,
          ];
        }),
      );
    f.grid(tongue(0.02).toReversed());
    f.grid(tongue(0));
  }
}
