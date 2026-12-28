/** What is being loaded: chests of tea, crates, sacks; nets and tarpaulins stretched between posts. */
import type { V3 } from "@vektor/shell";
import type { Ledge, Level, Solid } from "../../core/level";
import { ball, sheet } from "../../look/forms";
import type { Model } from "../../look/kit";
import { dice, hills } from "../../look/noise";
import { limb } from "../foes/shape";
import { leafMark, type P2, type Palette, slab, slack, X, Y } from "./plan";

/** Its foot at `y`, its top exactly `h` over that. */
function chest(m: Model, p: Palette, [x, y]: P2, w: number, h: number, z: P2, seed: number): void {
  const r = dice(seed);
  const wood = p.chest[Math.floor(r(0, 3))]!;
  const [x0, x1, y1] = [x + 0.015, x + w - 0.015, y + h];
  slab(m, wood, [x0 + 0.05, x1 - 0.05], [y + 0.02, y1 - 0.02], [z[0] + 0.05, z[1] - 0.05]);
  slab(m, p.batten, [x0, x1], [y1 - 0.13, y1], [z[0], z[1]], 0.03);
  const b = 0.17;
  for (const face of [z[1], z[0] + 0.09]) {
    slab(m, p.batten, [x0, x1], [y + 0.01, y + b], [face - 0.09, face], 0.02);
    slab(m, p.batten, [x0, x1], [y1 - 0.13 - b, y1 - 0.13], [face - 0.09, face], 0.02);
    for (const q of [x0, x1 - b])
      slab(m, p.batten, [q, q + b], [y + b, y1 - 0.13 - b], [face - 0.09, face], 0.02);
  }
  for (const q of [x0, x1 - 0.08]) {
    slab(m, p.batten, [q, q + 0.08], [y + 0.01, y + b], [z[0] + 0.09, z[1] - 0.09], 0.02);
    slab(m, p.batten, [q, q + 0.08], [y1 - 0.13 - b, y1 - 0.13], [z[0] + 0.09, z[1] - 0.09], 0.02);
  }
  // Tin over the corners, with its nails.
  const f = z[1] + 0.008;
  for (const sx of [0, 1])
    for (const sy of [0, 1]) {
      const [cx, cy] = [sx ? x1 : x0, sy ? y1 : y + 0.01];
      const [dx, dy] = [sx ? -1 : 1, sy ? -1 : 1];
      m.flat(p.tin).prism(
        [
          [0, 0],
          [0.44 * dx, 0],
          [0.44 * dx, 0.12 * dy],
          [0.12 * dx, 0.44 * dy],
          [0, 0.44 * dy],
        ],
        [cx, cy, f],
        X,
        Y,
        0.012,
      );
      for (const [a, c] of [
        [0.08, 0.36],
        [0.36, 0.08],
        [0.09, 0.09],
      ] as const)
        ball(m.round(p.iron), [cx + a * dx, cy + c * dy, f + 0.014], [0.024, 0.024, 0.014], 6);
    }
  const middle: V3 = [x + w / 2, y + h / 2 + 0.03, z[1] - 0.035];
  leafMark(m, p, middle, X, Math.min(w, h) * 0.24, r(0.35, 0.6));
  // Lines of ink under it, as if there were words.
  for (let k = 0; k < 2; k++)
    slab(
      m,
      p.ink,
      [middle[0] - w * (0.2 - 0.06 * k), middle[0] + w * (0.2 - 0.06 * k)],
      [y + 0.34 - k * 0.1, y + 0.385 - k * 0.1],
      [middle[2], middle[2] + 0.008],
    );
}

/** Boards with gaps, and what is packed in it peeps out. */
function slats(m: Model, p: Palette, [x, y]: P2, w: number, h: number, z: P2, seed: number): void {
  const r = dice(seed);
  const [x0, x1, y1] = [x + 0.015, x + w - 0.015, y + h];
  slab(m, p.core, [x0 + 0.12, x1 - 0.12], [y + 0.03, y1 - 0.1], [z[0] + 0.12, z[1] - 0.12]);
  const n = Math.max(3, Math.round(h / 0.55));
  const step = (h - 0.12) / n;
  for (let i = 0; i < n; i++) {
    const ys: P2 = [y + 0.02 + step * i, y + step * (i + 1) - 0.09];
    slab(m, p.slat, [x0, x1], ys, [z[1] - 0.1 - r(0, 0.02), z[1] - r(0, 0.02)], 0.022);
    for (const q of [x0, x1 - 0.1])
      slab(m, p.slat, [q, q + 0.1], ys, [z[0] + 0.05, z[1] - 0.1], 0.022);
  }
  for (const q of [x0 + 0.05, x1 - 0.35])
    slab(m, p.batten, [q, q + 0.3], [y + 0.01, y1 - 0.13], [z[1] - 0.02, z[1] + 0.05], 0.025);
  m.flat(p.batten).prism(
    [
      [x0 + 0.36, y + 0.06],
      [x0 + 0.66, y + 0.06],
      [x1 - 0.36, y1 - 0.2],
      [x1 - 0.66, y1 - 0.2],
    ],
    [0, 0, z[1] + 0.012],
    X,
    Y,
    0.03,
  );
  const lid = 4;
  const d = (z[1] - z[0]) / lid;
  for (let i = 0; i < lid; i++)
    slab(
      m,
      p.batten,
      [x0, x1],
      [y1 - 0.12, y1],
      [z[0] + d * i + 0.012, z[0] + d * (i + 1) - 0.012],
      0.024,
    );
}

/** Sacks between two pallets. */
function sacks(m: Model, p: Palette, [x, y]: P2, w: number, h: number, z: P2, seed: number): void {
  const r = dice(seed);
  slab(m, p.slat, [x + 0.02, x + w - 0.02], [y + h - 0.14, y + h], z, 0.03);
  slab(m, p.slat, [x + 0.02, x + w - 0.02], [y, y + 0.14], z, 0.03);
  slab(m, p.core, [x + 0.3, x + w - 0.3], [y + 0.1, y + h - 0.1], [z[0] + 0.3, z[1] - 0.45]);
  const rows = Math.max(2, Math.round((h - 0.28) / 0.62));
  const high = (h - 0.28) / rows;
  for (let i = 0; i < rows; i++) {
    const n = Math.max(2, Math.round(w / 1.5));
    const long = w / n;
    for (let k = 0; k < n; k++) {
      const s = 1.6 + r();
      ball(
        m.round(p.sack),
        [x + long * (k + 0.5), y + 0.14 + high * (i + 0.5), z[1] - 0.62 - r(0, 0.08)],
        [long * 0.5, high * 0.56, 0.62],
        22,
        0.6,
        ([a, b, c]) => {
          const pinch = Math.abs(a / (long * 0.5)) ** 6;
          const fold = 0.025 * Math.sin(a * 9 * s + c * 7) + 0.015 * Math.sin(b * 23 + a * 5);
          return [a, b * (1 - 0.35 * pinch) + fold, c * (1 - 0.25 * pinch) + fold];
        },
      );
      if ((i + k) % 2 === 0)
        leafMark(
          m,
          p,
          [x + long * (k + 0.5), y + 0.16 + high * (i + 0.5), z[1] + 0.012],
          X,
          high * 0.3,
          0.5,
        );
    }
  }
  for (const q of [x + w * 0.2, x + w * 0.8])
    limb(
      m.round(p.rope),
      [
        [q, y + h + 0.01, z[1] - 0.7],
        [q, y + h + 0.012, z[1] + 0.02],
        [q + 0.02, y + h * 0.5, z[1] + 0.08],
        [q, y + 0.04, z[1] + 0.03],
      ],
      () => 0.034,
      6,
    );
}

/** Fills a solid with what fits. */
export function stack(m: Model, p: Palette, s: Solid, seed: number): void {
  const r = dice(seed * 13 + 5);
  const rows = Math.max(1, Math.round(s.h / 2.65));
  const h = s.h / rows;
  for (let i = 0; i < rows; i++) {
    const n = s.w > 4.4 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const w = s.w / n;
      const z: P2 = [-1.55 + r(0, 0.12), 1.5 - r(0, 0.14)];
      const at: P2 = [s.x + w * k, s.y + h * i];
      const kind = (seed + i * 2 + k) % 4;
      const make = kind === 1 ? slats : kind === 3 && rows > 1 ? sacks : chest;
      make(m, p, at, w, h, z, seed * 100 + i * 10 + k);
    }
  }
}

/** A chest anywhere, for what only stands about. */
export function loose(
  m: Model,
  p: Palette,
  x: number,
  y: number,
  z: number,
  w: number,
  seed: number,
): void {
  const h = w * 0.86;
  const make = seed % 3 === 1 ? slats : seed % 3 === 2 ? sacks : chest;
  make(m, p, [x - w / 2, y], w, h, [z - w * 0.4, z + w * 0.4], seed);
}

/** How a cloth sags. */
const dip = (u: number, v: number): number =>
  -0.012 - 0.06 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);

/** Between four posts: a net with corks along its edge, or canvas laced to a frame. */
export function stretched(m: Model, p: Palette, l: Ledge, level: Level, seed: number): void {
  const [x0, x1, y] = [l.x, l.x + l.w, l.y];
  const [z0, z1] = [-1.15, 1.15];
  const footAt = (x: number): number =>
    Math.max(
      ...level.solids
        .filter((s) => x > s.x && x < s.x + s.w && s.y + s.h < y)
        .map((s) => s.y + s.h),
    );
  // Spars along both sides carry it; the posts stand behind, with a strut to the front.
  for (const z of [z0, z1])
    limb(
      m.round(p.pile),
      [
        [x0, y - 0.1, z],
        [x1, y - 0.1, z],
      ],
      () => 0.1,
      10,
    );
  for (const x of [x0 + 0.12, x1 - 0.12]) {
    const foot = footAt(x);
    limb(
      m.round(p.pile),
      [
        [x, foot, z0 - 0.16],
        [x, y + 0.5, z0 - 0.16],
      ],
      () => 0.13,
      10,
    );
    ball(m.round(p.brass), [x, y + 0.54, z0 - 0.16], [0.15, 0.11, 0.15], 12);
    limb(
      m.round(p.pile),
      [
        [x, y - 1.5, z0 - 0.12],
        [x, y - 0.17, z1 - 0.05],
      ],
      () => 0.07,
      8,
    );
    limb(
      m.round(p.pile),
      [
        [x, y - 0.12, z0 - 0.2],
        [x, y - 0.12, z1 + 0.1],
      ],
      () => 0.085,
      8,
    );
  }
  if (seed % 2) {
    const cloth = seed % 4 === 1 ? p.canvas : p.teal;
    sheet(
      m.round(cloth),
      18,
      8,
      (u, v): V3 => [x0 + (x1 - x0) * u, y + dip(u, v), z1 + 0.1 - (z1 - z0 + 0.2) * v],
      true,
    );
    // What hangs over the front, in folds.
    sheet(
      m.round(cloth),
      40,
      6,
      (u, v): V3 => [
        x0 + (x1 - x0) * u,
        y - 0.012 - (0.62 + 0.1 * Math.sin(u * 17)) * (1 - v),
        z1 + 0.12 + 0.07 * (1 - v) * Math.sin(u * 29 + 2 * hills(u * 5, 0, seed)),
      ],
      true,
    );
    for (let i = 0; i <= 7; i++) {
      const x = x0 + 0.1 + ((x1 - x0 - 0.2) * i) / 7;
      ball(m.round(p.brass), [x, y - 0.16, z1 + 0.18], [0.05, 0.05, 0.03], 8);
    }
    return;
  }
  const [nx, nz] = [Math.round((x1 - x0) / 0.27), 8];
  const at = (u: number, v: number): V3 => [
    x0 + (x1 - x0) * u,
    y - 0.035 + dip(u, v),
    z0 + (z1 - z0) * v,
  ];
  for (let i = 0; i <= nx; i++)
    limb(
      m.round(p.net),
      [0, 0.25, 0.5, 0.75, 1].map((v) => at(i / nx, v)),
      () => 0.034,
      5,
    );
  for (let k = 0; k <= nz; k++)
    limb(
      m.round(p.net),
      [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => at(u, k / nz)),
      () => 0.036,
      5,
    );
  // It hangs over the front in meshes, with corks.
  for (let i = 0; i < nx; i++)
    for (const way of [0, 1])
      limb(
        m.round(p.net),
        [0, 1, 2].map((k): V3 => {
          const u = (i + ((k + way) % 2)) / nx;
          return [x0 + (x1 - x0) * u, y - 0.05 - 0.26 * k, z1 + 0.12 + 0.02 * k];
        }),
        () => 0.026,
        5,
      );
  slack(m, p.rope, [x0, y - 0.58, z1 + 0.16], [x1, y - 0.58, z1 + 0.16], 0.03, 0.045);
  slack(m, p.rope, [x0 - 0.05, y - 0.035, z1 + 0.1], [x1 + 0.05, y - 0.035, z1 + 0.1], 0, 0.055);
  for (let i = 0; i < 5; i++)
    ball(
      m.round(i % 2 ? p.oxblood : p.ochre),
      [x0 + ((x1 - x0) * (i + 0.5)) / 5, y - 0.6, z1 + 0.18],
      [0.16, 0.12, 0.12],
      12,
    );
}

/** The solid over the gate stands on this: a frame of iron, open in front. */
export function gantry(m: Model, p: Palette, s: Solid, floor: number): void {
  const z = -1.75;
  for (const x of [s.x + 0.2, s.x + s.w - 0.2]) {
    slab(m, p.iron, [x - 0.16, x + 0.16], [floor, s.y + s.h * 0.6], [z - 0.16, z + 0.16], 0.03);
    slab(m, p.iron, [x - 0.3, x + 0.3], [floor, floor + 0.12], [z - 0.3, z + 0.3], 0.03);
    m.flat(p.iron).prism(
      [
        [z, s.y - 0.02],
        [z, s.y - 1.9],
        [z + 0.2, s.y - 1.9],
        [1.3, s.y - 0.2],
        [1.3, s.y - 0.02],
      ],
      [x, 0, 0],
      [0, 0, 1],
      Y,
      0.06,
    );
  }
  for (const q of [-1.5, 1.35])
    slab(m, p.iron, [s.x, s.x + s.w], [s.y - 0.18, s.y + 0.06], [q - 0.1, q + 0.1], 0.03);
}
