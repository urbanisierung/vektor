/** Where everything of the winter market is, what it is made of, and the shapes that its parts share. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball, star } from "../../look/forms";
import type { Kit, Model } from "../../look/kit";
import { dice, hills, smooth } from "../../look/noise";
import { limb } from "../foes/shape";

export type P2 = readonly [number, number];
export const X: V3 = [1, 0, 0];
export const Y: V3 = [0, 1, 0];
export const Z: V3 = [0, 0, 1];
export const TAU = Math.PI * 2;
/** Front and back of what one walks on, and how deep down one still sees something. */
export const FRONT = 1.75;
export const BACK = -4.2;
export const FOOT = -9;

export type Palette = ReturnType<typeof createPalette>;
export function createPalette({ stuff }: Kit) {
  const { of, plain, glow } = stuff;
  const ice = (colour: number, more: number): MaterialId =>
    of("own_ice", colour, {
      clearcoat: 0.6,
      lit: true,
      emissive: [0.03 * more, 0.1 * more, 0.17 * more],
    });
  const wood = (colour: number, tiling = 0.4): MaterialId => of("board", colour, { tiling });
  const paint = (colour: number): MaterialId =>
    of("enamel", colour, { tiling: 0.5, clearcoat: 0.55 });
  return {
    snow: of("own_snow", 0xf2f6ff),
    /** Lies far away or in the shade: a little darker, coarser. */
    field: of("own_snow", 0xdfe8fa, { tiling: 0.09 }),
    rime: plain({ baseColor: [0.8, 0.87, 0.95], roughness: 0.7 }),
    ice: ice(0xeaf8ff, 1),
    iceTop: ice(0xffffff, 1.35),
    iceDark: ice(0xa8cbe0, 0.7),
    clear: plain({
      baseColor: [0.5, 0.75, 0.9],
      roughness: 0.06,
      clearcoat: 1,
      emissive: [0.012, 0.04, 0.065],
    }),
    stone: [0xc6c4c8, 0xaeb0ba, 0xd0c8c0, 0x9b9fac].map((c) =>
      of("limestone", c, { baseColor: scaled(c, 1.5) }),
    ),
    mortar: of("limestone", 0x6c6e78),
    wall: of("limestone", 0x9a9eae),
    oak: wood(0xb98652),
    dark: wood(0x6b4a34),
    pale: wood(0xe2b984),
    beam: wood(0x54392a, 0.3),
    bark: of("clay", 0x5e4634, { tiling: 0.7 }),
    cut: wood(0xe8c08a, 0.5),
    red: of("cloth", 0xd2362c),
    cream: of("cloth", 0xf6ead0),
    green: of("cloth", 0x2f7a56),
    blue: of("cloth", 0x3a62a8),
    felt: of("cloth", 0x7c2f38),
    plaster: [0xf0dcb8, 0xd9a578, 0xc9d0c4, 0xe0b48c, 0xb8c4d4].map((c) =>
      of("clay", c, { tiling: 0.2 }),
    ),
    iron: of("metal", 0x3c3b40, { metallic: 0.6, roughness: 0.9, tiling: 0.7 }),
    brass: plain({ baseColor: [0.86, 0.58, 0.22], roughness: 0.24, metallic: 1 }),
    tin: of("metal", 0xc8c8c8, { metallic: 0.8, roughness: 0.8, tiling: 0.7 }),
    enamelRed: paint(0xc92a22),
    enamelBlue: paint(0x2b5fb0),
    enamelGreen: paint(0x2a7c54),
    enamelCream: paint(0xf6ecd4),
    enamelGold: paint(0xe8a832),
    balls: (
      [
        [0.8, 0.05, 0.04],
        [0.85, 0.5, 0.1],
        [0.06, 0.2, 0.65],
        [0.05, 0.4, 0.22],
        [0.72, 0.75, 0.8],
      ] as const
    ).map((c) => plain({ baseColor: c, roughness: 0.12, metallic: 0.55, clearcoat: 1 })),
    ginger: of("clay", 0x9a5426, { tiling: 0.9 }),
    icing: plain({ baseColor: [0.92, 0.9, 0.86], roughness: 0.6 }),
    wax: plain({ baseColor: [0.9, 0.8, 0.6], roughness: 0.45, emissive: [0.16, 0.06, 0.015] }),
    waxRed: plain({
      baseColor: [0.62, 0.05, 0.04],
      roughness: 0.4,
      emissive: [0.08, 0.004, 0.002],
    }),
    fir: [0x2f5844, 0x254a3a, 0x3a6348].map((c) => of("clay", c, { tiling: 1.2 })),
    twig: plain({ baseColor: [0.1, 0.055, 0.03], roughness: 0.9 }),
    rope: of("cloth", 0xb99867, { tiling: 1.6 }),
    wire: plain({ baseColor: [0.02, 0.03, 0.025], roughness: 0.8 }),
    black: plain({ baseColor: [0.008, 0.008, 0.01], roughness: 0.7 }),
    figure: plain({ baseColor: [0.02, 0.022, 0.035], roughness: 0.95 }),
    bulb: glow(15, 7.4, 2.4),
    flame: glow(13, 6.4, 1.7),
    lamp: glow(9, 4.6, 1.5),
    pane: glow(3.6, 1.7, 0.5),
    dimpane: glow(1.5, 0.66, 0.2),
    farpane: glow(2.4, 1.15, 0.36),
    paper: glow(4.4, 1.5, 0.35),
    paperRed: glow(3.4, 0.36, 0.12),
  };
}
const scaled = (hex: number, k: number): [number, number, number] =>
  [16, 8, 0].map((s) => (((hex >> s) & 255) / 255) ** 2.2 * k) as [number, number, number];

/** A box by its ends. */
export function slab(
  m: Model,
  material: MaterialId,
  [x0, x1]: P2,
  [y0, y1]: P2,
  [z0, z1]: P2,
  bevel = 0,
): void {
  m.flat(material).box(
    [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
    bevel,
  );
}

/**
 * Snow from `x0` to `x1` and from `z0` at the back to `z1` in front, its surface at `top(x)` where one walks. It is `deep` thick, hangs over the
 * front, and rises to a soft bank at the back. `open`: whether its left and right end are free and hang over, too.
 */
export function blanket(
  m: Model,
  material: MaterialId,
  [x0, x1]: P2,
  top: (x: number) => number,
  [z0, z1]: P2,
  {
    deep = 0.45,
    open = [true, true],
    bank = 0.3,
    lip = 0.3,
    seed = 1,
    step = 0.4,
  }: {
    deep?: number;
    open?: readonly [boolean, boolean];
    bank?: number;
    lip?: number;
    seed?: number;
    step?: number;
  } = {},
): void {
  // Across: how far back 0..1, how far out over the edge, how far down.
  const n = Math.max(2, Math.round((x1 - x0) / step));
  const along: { x: number; down: number; in: number }[] = [];
  const end = (side: 0 | 1): void => {
    const [x, s] = side ? [x1, 1] : [x0, -1];
    const list = [
      { x: x - s * 0.02, down: 1, in: 1 },
      { x: x + s * 0.1 * (lip / 0.3), down: 0.86, in: 0.6 },
      { x: x + s * 0.16 * (lip / 0.3), down: 0.5, in: 0.25 },
      { x: x + s * 0.08 * (lip / 0.3), down: 0.14, in: 0.08 },
      { x: x - s * 0.1, down: 0.02, in: 0 },
    ];
    along.push(...(side ? list.toReversed() : list));
  };
  if (open[0]) end(0);
  for (let i = open[0] ? 1 : 0; i <= n - (open[1] ? 1 : 0); i++)
    along.push({ x: x0 + ((x1 - x0) * i) / n, down: 0, in: 0 });
  if (open[1]) end(1);
  const back = z1 - z0;
  const rows: V3[][] = [];
  const cut: readonly (readonly [number, number, number])[] = [
    [0, -0.05, 1],
    [0, 0.55, 0.98],
    [0, 0.95, 0.72],
    [0, 0.9, 0.36],
    [0, 0.55, 0.09],
    [0, 0.05, 0.01],
    [0.18, 0, 0],
    [0.4, 0, 0],
    [0.62, 0, -0.35],
    [0.8, 0, -0.8],
    [0.92, 0, -1],
    [1, 0, -0.9],
  ];
  for (const [t, out, down] of cut)
    rows.push(
      along.map((a): V3 => {
        const wave =
          hills(a.x * 0.8, seed * 7.3, 3) * 0.55 + hills(a.x * 2.3, seed * 3.1, 9) * 0.25;
        const over = lip * out * (1 + 0.6 * wave) * (1 - 0.9 * a.in);
        const z = z1 - back * t + over;
        const y = top(Math.min(x1, Math.max(x0, a.x)));
        const thick = deep * (1 + 0.45 * wave * (out > 0 ? 1 : 0));
        if (down >= 0) return [a.x, y - Math.max(a.down * deep, down * thick), z];
        const heap =
          bank *
          -down *
          (1 + 0.7 * hills(a.x * 0.55, t * 4 + seed, 17)) *
          (1 - Math.min(1, a.down * 3));
        return [a.x, y - a.down * deep + heap, z];
      }),
    );
  m.round(material).grid(rows);
}

/** A cushion of snow on something small. */
export function pad(
  m: Model,
  p: Palette,
  [x, y, z]: V3,
  rx: number,
  rz: number,
  high: number,
  seed = 0,
): void {
  ball(m.round(p.snow), [x, y, z], [rx, high, rz], 14, 0.8, ([a, b, c]) => {
    const k = 1 + 0.09 * Math.sin(a * 5 + seed) * Math.cos(c * 4 + seed * 2);
    return [a * k, Math.max(b, -high * 0.12), c * k];
  });
}

/** Small icicles under an edge. */
export function fringe(
  m: Model,
  p: Palette,
  a: V3,
  b: V3,
  seed: number,
  most = 0.6,
  apart = 0.3,
): void {
  const r = dice(seed);
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  for (let d = apart * r(); d < long; d += apart * r(0.5, 1.6)) {
    const t = d / long;
    const at: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const high = most * r() ** 1.7 + 0.08;
    const w = 0.025 + 0.055 * (high / most);
    m.round(p.clear).lathe(
      [
        [-high, 0],
        [-high * 0.6, w * 0.45],
        [-high * 0.25, w * 0.75],
        [0.02, w * 1.25],
      ],
      6,
      at,
      "y",
    );
  }
}

/** Between two points a rope that sags. */
export const sagging = (a: V3, b: V3, sag: number, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = i / n;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
  });

/** A string of bulbs. Returns where they hang. */
export function bulbs(
  m: Model,
  p: Palette,
  a: V3,
  b: V3,
  sag: number,
  apart = 0.9,
  size = 0.13,
): V3[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(3, Math.round(long / apart));
  const path = sagging(a, b, sag, n);
  limb(m.round(p.wire), path, () => 0.028 + size * 0.08, 4);
  const out: V3[] = [];
  for (let i = 1; i < n; i++) {
    const [x, y, z] = path[i]!;
    m.round(p.wire).lathe(
      [
        [-size * 0.9, size * 0.42],
        [0, size * 0.42],
        [0.02, 0],
      ],
      6,
      [x, y, z],
      "y",
    );
    ball(m.round(p.bulb), [x, y - size * 1.75, z], [size * 0.85, size * 1.15, size * 0.85], 7);
    out.push([x, y - size * 1.7, z]);
  }
  return out;
}

/** A lantern of iron and glass; `at` is the hook on top. Its flame is 0.62 * `s` below. */
export function lantern(m: Model, p: Palette, [x, y, z]: V3, s = 1, snowy = true): void {
  const w = 0.24 * s;
  const lit = m.flat(p.lamp);
  lit.box([x, y - 0.63 * s, z], [w * 0.8, 0.26 * s, w * 0.8]);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      slab(
        m,
        p.iron,
        [x + a * w - 0.03 * s, x + a * w + 0.03 * s],
        [y - 0.94 * s, y - 0.34 * s],
        [z + b * w - 0.03 * s, z + b * w + 0.03 * s],
      );
  for (const a of [-1, 1]) {
    slab(
      m,
      p.iron,
      [x - 0.018 * s, x + 0.018 * s],
      [y - 0.92 * s, y - 0.34 * s],
      [z + a * w * 0.86 - 0.015 * s, z + a * w * 0.86 + 0.015 * s],
    );
    slab(
      m,
      p.iron,
      [x + a * w * 0.86 - 0.015 * s, x + a * w * 0.86 + 0.015 * s],
      [y - 0.92 * s, y - 0.34 * s],
      [z - 0.018 * s, z + 0.018 * s],
    );
  }
  slab(
    m,
    p.iron,
    [x - w * 1.25, x + w * 1.25],
    [y - 1.0 * s, y - 0.92 * s],
    [z - w * 1.25, z + w * 1.25],
    0.015 * s,
  );
  const tip: V3 = [x, y - 0.08 * s, z];
  const q = w * 1.45;
  const e = y - 0.36 * s;
  const c: V3[] = [
    [x - q, e, z + q],
    [x + q, e, z + q],
    [x + q, e, z - q],
    [x - q, e, z - q],
  ];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [c[i]!, c[(i + 1) % 4]!];
    m.flat(p.iron).tri(a, b, tip);
  }
  m.flat(p.iron).face(c, [0, -1, 0]);
  if (snowy)
    ball(
      m.round(p.snow),
      [x, e + 0.02 * s, z],
      [q * 1.02, 0.25 * s, q * 1.02],
      12,
      0.85,
      ([a, b, d]) => [a, Math.max(0, b), d],
    );
  limb(
    m.round(p.iron),
    Array.from({ length: 9 }, (_, i): V3 => {
      const t = (i / 8) * TAU;
      return [x + Math.sin(t) * 0.06 * s, y - 0.05 * s + Math.cos(t) * 0.06 * s, z];
    }),
    () => 0.016 * s,
    4,
  );
}

/** A star of folded paper with a light in it. */
export function paperStar(m: Model, material: MaterialId, at: V3, r: number, tilt = 0): void {
  const u: V3 = [Math.cos(tilt), Math.sin(tilt), 0];
  const v: V3 = [-Math.sin(tilt), Math.cos(tilt), 0];
  star(m.flat(material), at, u, v, r, r * 0.34);
}

/** How high the way is, softened, so that the town behind does not jump. */
const known = new WeakMap<Level, Float64Array>();
export function wayAt(level: Level, x: number): number {
  let sums = known.get(level);
  const [from, step] = [level.left - 200, 1];
  if (!sums) {
    const raw = (at: number): number => {
      let [y, best] = [0, Infinity];
      for (const s of level.solids) {
        if (s.y !== FOOT) continue;
        const off = Math.max(s.x - at, at - s.x - s.w, 0);
        if (off < best) [y, best] = [s.y + s.h, off];
      }
      for (const r of level.ramps)
        if (at >= r.x && at <= r.x + r.w) y = r.y0 + ((r.y1 - r.y0) * (at - r.x)) / r.w;
      return y;
    };
    const n = level.right + 200 - from;
    const all = Float64Array.from({ length: n }, (_, i) => raw(from + i * step));
    sums = all.map((_, i) => {
      let [sum, w] = [0, 0];
      for (let k = -12; k <= 12; k++) {
        const g = Math.exp(-(k * k) / 60);
        sum += g * all[Math.min(n - 1, Math.max(0, i + k))]!;
        w += g;
      }
      return sum / w;
    });
    known.set(level, sums);
  }
  const at = Math.min(sums.length - 2, Math.max(0, x - from));
  const i = Math.floor(at);
  return sums[i]! + (sums[i + 1]! - sums[i]!) * (at - i);
}
/** The snow behind the way: a square that falls gently to the old town. */
export function squareAt(level: Level, x: number, z: number): number {
  const far = smooth(-14, -70, z);
  // Far away it no longer follows the way.
  const near = wayAt(level, x) - 1.3;
  const mean = 3.2 + 1.6 * Math.sin(x * 0.012);
  const fall = 9 * smooth(-13, -56, z);
  return near * (1 - far) + mean * far - fall + 0.25 * hills(x * 0.13, z * 0.13, 5) * (1 + far * 3);
}
